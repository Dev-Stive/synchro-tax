/**
 * Rôle : Dépôt SQL de `ussd_sessions`. Seul point d'accès SQL à la
 * table. Toutes les requêtes passent par `TenantContextRunner`.
 *
 * ⚠️ **Particularités** :
 *   - **Table anonyme-accessible** : `user_id` est nullable ; une
 *     session peut exister AVANT que l'utilisateur ne soit authentifié.
 *     Le webhook utilise `ctx = { userId: null, organizationIds: [] }`.
 *   - **`msisdn_hash`** = HMAC-SHA256 du MSISDN. Le numéro brut
 *     n'existe nulle part en DB (minimisation RGPD).
 *   - **Clé unique composite** `(shortcode, operator_session_id)` — le
 *     webhook est idempotent par construction au niveau session :
 *     deux appels du même `operatorSessionId` sur le même `shortcode`
 *     ciblent la même ligne.
 *   - **`context` JSONB ≤ 4096 octets** (contrainte DB). Le service
 *     vérifie la taille avant UPDATE.
 *   - **Pas de `row_version`, pas d'`updated_at`** : les writes sont
 *     monotones (`last_activity_at = now()`, `state = X`,
 *     `closed_at = now()`). Pas de verrou optimiste nécessaire.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `ussd_sessions`.
 *
 * À implémenter :
 *   - `findActiveByOperatorSession(ctx, shortcode, operatorSessionId)`
 *   - `findById(ctx, id)`
 *   - `create(ctx, input)`
 *   - `updateState(ctx, id, newState, newContext)`
 *   - `close(ctx, id)`
 *   - `deleteExpired(ctx, before)` (worker)
 *
 * À respecter :
 *   - Jamais d'interpolation : `$1`, `$2`, …
 *   - `SELECT` explicite des colonnes (pas de `SELECT *`).
 *   - `updateState` valide la taille du `context` sérialisé AVANT
 *     l'UPDATE (throws `BadRequestException` sinon — évite un rejet
 *     DB peu informatif).
 *   - `findActiveByOperatorSession` filtre `closed_at IS NULL AND
 *     expires_at > now()` — une session expirée n'est plus "active".
 *     Le webhook en crée une nouvelle.
 *
 * Migrations d'origine : 0002_identity, 0011_row_level_security,
 *   0019_channels_security
 */

import { BadRequestException, Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { UssdContext, UssdState } from './ussd-sessions.dto';
import { USSD_SESSION_TTL_SECONDS } from './ussd-sessions.dto';

/** Taille max du `context` JSONB (contrainte DB). */
const MAX_CONTEXT_BYTES = 4096;

/**
 * Row d'une session USSD — **sans `msisdn` brut** (jamais stocké).
 */
export interface UssdSessionRow {
  id: string;
  countryCode: string;
  shortcode: string;
  operatorSessionId: string;
  msisdnHash: string;
  userId: string | null;
  state: UssdState;
  context: UssdContext;
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  closedAt: Date | null;
}

/** Colonnes sélectionnées par les SELECT. */
const SELECT_COLUMNS = `
  id,
  country_code            AS "countryCode",
  shortcode,
  operator_session_id     AS "operatorSessionId",
  msisdn_hash             AS "msisdnHash",
  user_id                 AS "userId",
  state,
  context,
  created_at              AS "createdAt",
  last_activity_at        AS "lastActivityAt",
  expires_at              AS "expiresAt",
  closed_at               AS "closedAt"
`;

/**
 * Entrée de `create()`. Appelée par `UssdSessionsService.processWebhook()`.
 */
export interface CreateUssdSessionInput {
  countryCode: string;
  shortcode: string;
  operatorSessionId: string;
  /** HMAC-SHA256 hex du MSISDN (jamais le numéro en clair). */
  msisdnHash: string;
  /** UUID de l'utilisateur, si déjà résolu (MSISDN connu et vérifié). */
  userId: string | null;
  state: UssdState;
  context: UssdContext;
}

@Injectable()
export class UssdSessionsRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche la session USSD **active** correspondant à un
   * `(shortcode, operatorSessionId)`.
   *
   * « Active » = `closed_at IS NULL` ET `expires_at > now()`. Une
   * session expirée est ignorée (le webhook en créera une nouvelle).
   *
   * C'est la méthode de résolution principale du webhook — la clé
   * unique composite garantit au plus une ligne active.
   *
   * @param ctx              Contexte tenant (typiquement `{ userId: null }`)
   * @param shortcode        Code court USSD
   * @param operatorSessionId Identifiant de session côté opérateur
   */
  async findActiveByOperatorSession(
    ctx: TenantContext,
    shortcode: string,
    operatorSessionId: string,
  ): Promise<UssdSessionRow | null> {
    return this.queryOne<UssdSessionRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM ussd_sessions
        WHERE shortcode = $1
          AND operator_session_id = $2
          AND closed_at IS NULL
          AND expires_at > now()`,
      [shortcode, operatorSessionId],
    );
  }

  /**
   * Cherche une session par ID (admin / debug). Inclut les sessions
   * fermées/expirées.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<UssdSessionRow | null> {
    return this.queryOne<UssdSessionRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM ussd_sessions WHERE id = $1`,
      [id],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle session.
   *
   * `expires_at` est calculé côté SQL (`now() + ttl`) pour éviter les
   * dérives d'horloge entre Node et PostgreSQL.
   *
   * ⚠️ Course possible : deux webhooks concurrents pour le même
   * `(shortcode, operatorSessionId)` peuvent tous deux tenter un
   * INSERT. PostgreSQL fait échouer le second avec `23505` (unique
   * violation). Le service catch et retombe sur `findActiveByOperatorSession`.
   */
  async create(
    ctx: TenantContext,
    input: CreateUssdSessionInput,
  ): Promise<UssdSessionRow> {
    this.assertContextSize(input.context);

    const row = await this.queryOne<UssdSessionRow>(
      ctx,
      `INSERT INTO ussd_sessions
         (country_code, shortcode, operator_session_id, msisdn_hash,
          user_id, state, context, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb,
               now() + make_interval(secs => $8))
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.countryCode,
        input.shortcode,
        input.operatorSessionId,
        input.msisdnHash,
        input.userId,
        input.state,
        JSON.stringify(input.context),
        USSD_SESSION_TTL_SECONDS,
      ],
    );
    if (!row) {
      throw new Error('ussd_sessions: INSERT sans RETURNING');
    }
    return row;
  }

  /**
   * Met à jour l'état + le contexte d'une session.
   *
   * Bump aussi `last_activity_at = now()` — l'activité est intrinsèque
   * à un changement d'état. Pas besoin d'une méthode séparée
   * `touchActivity`.
   *
   * @throws BadRequestException si `context` sérialisé > 4096 octets
   * @returns La row mise à jour, ou `null` si introuvable
   */
  async updateState(
    ctx: TenantContext,
    id: string,
    newState: UssdState,
    newContext: UssdContext,
  ): Promise<UssdSessionRow | null> {
    this.assertContextSize(newContext);

    return this.queryOne<UssdSessionRow>(
      ctx,
      `UPDATE ussd_sessions
          SET state = $1,
              context = $2::jsonb,
              last_activity_at = now()
        WHERE id = $3
        RETURNING ${SELECT_COLUMNS}`,
      [newState, JSON.stringify(newContext), id],
    );
  }

  /**
   * Ferme une session (soft-close via `closed_at`).
   *
   * Bump aussi `last_activity_at`. Idempotent : si déjà fermée,
   * l'UPDATE n'affecte aucune ligne et `null` est retourné.
   */
  async close(ctx: TenantContext, id: string): Promise<UssdSessionRow | null> {
    return this.queryOne<UssdSessionRow>(
      ctx,
      `UPDATE ussd_sessions
          SET closed_at = now(),
              last_activity_at = now()
        WHERE id = $1
          AND closed_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      [id],
    );
  }

  /**
   * Supprime les sessions expirées avant `before` — réservé au worker
   * `expiry-purger`.
   */
  async deleteExpired(ctx: TenantContext, before: Date): Promise<number> {
    return this.execute(
      ctx,
      `DELETE FROM ussd_sessions
        WHERE expires_at < $1
          AND (closed_at IS NOT NULL OR expires_at < now())`,
      [before],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie que le `context` sérialisé ne dépasse pas 4096 octets
   * (contrainte DB `ussd_sessions_context_check`). Lance une erreur
   * explicite plutôt que de laisser PostgreSQL rejeter.
   */
  private assertContextSize(context: UssdContext): void {
    const size = Buffer.byteLength(JSON.stringify(context), 'utf8');
    if (size > MAX_CONTEXT_BYTES) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/ussd-context-too-large',
        title: 'Contexte USSD trop volumineux',
        status: 400,
        detail: `Le contexte sérialisé fait ${size} octets (max ${MAX_CONTEXT_BYTES}).`,
        code: 'ussd.context_too_large',
      });
    }
  }
}
