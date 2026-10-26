/**
 * Rôle : Dépôt SQL de `verification_challenges`. Seul point d'accès SQL
 * à la table. Toutes les requêtes passent par `TenantContextRunner`
 * (RLS appliquée par la base).
 *
 * ⚠️ Particularité : `verification_challenges` est **user-scoped** (FK
 * `user_id`), pas org-scoped. La RLS (migration 0011) autorise :
 *   - SELECT/UPDATE/DELETE où `user_id = app.user_id`
 *   - INSERT où `user_id = app.user_id`
 * Le `RegisterUseCase` positionne `ctx.userId = new_user.id` avant
 * l'INSERT.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `verification_challenges`.
 *
 * À implémenter :
 *   - `findAllActiveByUser(ctx, userId)` → rows actifs
 *   - `findActiveByUserAndPurpose(ctx, userId, purpose)` → row ou null
 *   - `deleteActiveByUser(ctx, userId, purpose)` → nombre supprimé
 *   - `create(ctx, input)` → row créée
 *   - `incrementAttempts(ctx, id)` → row mise à jour (null si max atteint)
 *   - `markConsumed(ctx, id)` → booléen (true si effectivement consommé)
 *   - `deleteExpired(ctx, before)` → nombre purgé
 *
 * À respecter :
 *   - Jamais d'interpolation : `$1`, `$2`, …
 *   - Ne JAMAIS sélectionner `code_hash` dans les méthodes de lecture
 *     renvoyant des rows exposées (le service en a besoin pour vérifier,
 *     mais `code_hash` ne doit jamais quitter le serveur).
 *   - Un `UPDATE`/`DELETE` ne touche qu'un utilisateur (`WHERE user_id = $1`).
 *   - `attempts` est incrémenté côté SQL (`attempts = attempts + 1`), pas
 *     côté JS, pour rester atomique sous concurrence.
 *
 * Migrations d'origine : 0002_identity, 0011_row_level_security
 */

import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ChallengeChannel,
  ChallengePurpose,
} from './verification-challenges.dto';

/**
 * Row d'un challenge — **inclut `codeHash`** (nécessaire au service pour
 * la vérification, mais jamais sérialisé en réponse HTTP).
 */
export interface ChallengeRow {
  id: string;
  channel: ChallengeChannel;
  target: string;
  purpose: ChallengePurpose;
  /** ⚠️ Sensible — ne jamais exposer. */
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
  expiresAt: Date;
  consumedAt: Date | null;
}

/**
 * Colonnes retournées par les SELECT du repository. Inclut `code_hash`
 * pour la vérification côté service.
 */
const SELECT_COLUMNS = `
  id,
  channel::text             AS channel,
  target,
  purpose::text             AS purpose,
  code_hash                 AS "codeHash",
  attempts,
  max_attempts              AS "maxAttempts",
  created_at                AS "createdAt",
  expires_at                AS "expiresAt",
  consumed_at               AS "consumedAt"
`;

/**
 * Entrée de `create()`. Appelée par `VerificationChallengesService`.
 */
export interface CreateChallengeRowInput {
  userId: string;
  channel: ChallengeChannel;
  target: string;
  purpose: ChallengePurpose;
  /** Empreinte HMAC-SHA256 hexadécimale du code (jamais le code en clair). */
  codeHash: string;
  /** Durée de vie du challenge (secondes). */
  ttlSeconds: number;
  /** Nombre maximal de tentatives (1–20). */
  maxAttempts: number;
}

@Injectable()
export class VerificationChallengesRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste tous les challenges actifs d'un utilisateur.
   *
   * « Actif » = `consumed_at IS NULL` ET `expires_at > now()`. Utilisé
   * par `VerificationChallengesService.verifyChallenge()` pour tester
   * le code fourni contre tous les challenges en cours (plusieurs
   * purposes peuvent coexister).
   *
   * @param ctx    Contexte tenant (RLS)
   * @param userId UUID de `users.id`
   */
  async findAllActiveByUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<ChallengeRow[]> {
    return this.query<ChallengeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM verification_challenges
        WHERE user_id = $1
          AND consumed_at IS NULL
          AND expires_at > now()
        ORDER BY created_at DESC`,
      [userId],
    );
  }

  /**
   * Cherche le challenge actif le plus récent pour un (user, purpose).
   *
   * Utilisé par les flows de resend (avant d'invalider et recréer).
   *
   * @param ctx     Contexte tenant
   * @param userId  UUID de l'utilisateur
   * @param purpose Purpose recherchée
   */
  async findActiveByUserAndPurpose(
    ctx: TenantContext,
    userId: string,
    purpose: ChallengePurpose,
  ): Promise<ChallengeRow | null> {
    return this.queryOne<ChallengeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM verification_challenges
        WHERE user_id = $1
          AND purpose = $2::challenge_purpose
          AND consumed_at IS NULL
          AND expires_at > now()
        ORDER BY created_at DESC
        LIMIT 1`,
      [userId, purpose],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Supprime les challenges actifs d'un (user, purpose).
   *
   * Appelée AVANT `create()` pour garantir qu'un seul challenge actif
   * existe par (user, purpose). Évite qu'un code obsolète ne reste
   * valide indéfiniment.
   *
   * @returns Nombre de challenges supprimés
   */
  async deleteActiveByUser(
    ctx: TenantContext,
    userId: string,
    purpose: ChallengePurpose,
  ): Promise<number> {
    return this.execute(
      ctx,
      `DELETE FROM verification_challenges
        WHERE user_id = $1
          AND purpose = $2::challenge_purpose
          AND consumed_at IS NULL`,
      [userId, purpose],
    );
  }

  /**
   * Insère un nouveau challenge.
   *
   * `expires_at` est calculé côté SQL (`now() + interval`) pour éviter
   * les dérives d'horloge entre Node et PostgreSQL.
   */
  async create(
    ctx: TenantContext,
    input: CreateChallengeRowInput,
  ): Promise<ChallengeRow> {
    const row = await this.queryOne<ChallengeRow>(
      ctx,
      `INSERT INTO verification_challenges
         (user_id, channel, target, purpose, code_hash, max_attempts, expires_at)
       VALUES ($1, $2::contact_channel, $3, $4::challenge_purpose, $5, $6,
               now() + make_interval(secs => $7))
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.userId,
        input.channel,
        input.target,
        input.purpose,
        input.codeHash,
        input.maxAttempts,
        input.ttlSeconds,
      ],
    );
    if (!row) {
      throw new Error('verification_challenges: INSERT sans RETURNING');
    }
    return row;
  }

  /**
   * Incrémente `attempts` de manière atomique.
   *
   * Si `attempts + 1 > max_attempts`, la mise à jour n'affecte aucune
   * ligne (WHERE bloque) et `null` est retourné : le challenge est
   * verrouillé, plus aucune vérification ne peut aboutir.
   *
   * @returns Le row après incrément, ou `null` si max_attempts atteint
   */
  async incrementAttempts(
    ctx: TenantContext,
    id: string,
  ): Promise<ChallengeRow | null> {
    return this.queryOne<ChallengeRow>(
      ctx,
      `UPDATE verification_challenges
          SET attempts = attempts + 1
        WHERE id = $1
          AND attempts < max_attempts
        RETURNING ${SELECT_COLUMNS}`,
      [id],
    );
  }

  /**
   * Marque un challenge comme consommé.
   *
   * Idempotent par construction : si `consumed_at` est déjà non-null,
   * l'UPDATE n'affecte aucune ligne. Permet au caller de détecter une
   * course (deux vérifications concurrentes du même code).
   *
   * @returns `true` si le challenge vient d'être consommé par cet appel
   */
  async markConsumed(ctx: TenantContext, id: string): Promise<boolean> {
    const count = await this.execute(
      ctx,
      `UPDATE verification_challenges
          SET consumed_at = now()
        WHERE id = $1
          AND consumed_at IS NULL`,
      [id],
    );
    return count > 0;
  }

  /**
   * Supprime les challenges expirés avant `before` — réservé au worker
   * `expiry-purger` (rétention).
   */
  async deleteExpired(ctx: TenantContext, before: Date): Promise<number> {
    return this.execute(
      ctx,
      `DELETE FROM verification_challenges
        WHERE expires_at < $1
          AND (consumed_at IS NOT NULL OR expires_at < now())`,
      [before],
    );
  }
}
