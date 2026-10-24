/**
 * Rôle : Applique `Idempotency-Key` sur les mutations : calcule l'empreinte
 * de la requête, réserve la clé dans `api_idempotency_keys`, et rejoue la
 * réponse mémorisée si la même clé est réutilisée avec le même contenu.
 *
 * Dépend de :
 *   - apps/api/src/database/tenant-context.ts (`TenantContextRunner`)
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *
 * Ressources DB touchées : api_idempotency_keys
 *
 * À respecter :
 *   - POST/PUT/PATCH/DELETE : header `Idempotency-Key` obligatoire (8-120 chars).
 *     → 400 si absent ou mal formé.
 *   - Routes exemptées : `/v1/auth/*` (login/register), `/v1/webhooks/*`
 *     (déduplication par `provider_event_id` en base), `/health/*`.
 *   - Empreinte = SHA-256(body canonique + method + path + user_id).
 *     → détecte la réutilisation abusive (même clé, contenu différent).
 *   - Réponse mémorisée = status + body (jamais les headers `Set-Cookie`).
 *   - Fenêtre : 24 h (`expires_at = now() + interval '24 hours'`).
 *   - Workflow : réserve → exécute → complète. Une requête en cours (clé
 *     réservée sans réponse) → 409.
 *   - Si `user_id` est null (route anonyme non exemptée), l'interceptor
 *     skip silencieusement (pas de notion d'idempotence user-scoped).
 *   - Aucun appel réseau dans l'empreinte (body uniquement).
 */

import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { mergeMap, of, type Observable } from 'rxjs';
import type { Request, Response } from 'express';

import { TenantContextRunner } from '../../database/tenant-context';
import { getOrInitContext } from '../decorators/current-context.decorator';

/**
 * Préfixes de routes exemptées d'idempotence.
 *
 * - `/v1/auth/` : login, register, reset, mfa — opérations sans état
 *   métier, une seconde requête ne crée pas de doublon.
 * - `/v1/webhooks/` : réception d'événements externes — dédupliqués par
 *   `provider_event_id` (contrainte UNIQUE en base).
 */
const SKIP_PREFIXES = ['/v1/auth/', '/v1/webhooks/', '/health/'] as const;

/** Durée de vie d'une clé d'idempotence (aligné sur `expires_at`). */
const TTL_HOURS = 24;

/** Longueur min/max d'une clé (contrainte `api_idempotency_keys`). */
const KEY_MIN_LENGTH = 8;
const KEY_MAX_LENGTH = 120;

/** Ligne de la table `api_idempotency_keys`. */
interface IdempotencyRow {
  request_fingerprint: string;
  response_status: number | null;
  response_body: unknown | null;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(private readonly runner: TenantContextRunner) {}

  /**
   * Applique l'idempotence sur les mutations protégées.
   *
   * @param context Contexte d'exécution Nest
   * @param next    Chaîne d'exécution
   */
  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    // ── 1. Méthodes concernées ─────────────────────────────────────────
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      return next.handle();
    }

    // ── 2. Routes exemptées ────────────────────────────────────────────
    const path = req.path;
    if (SKIP_PREFIXES.some((p) => path.startsWith(p))) {
      return next.handle();
    }

    // ── 3. Utilisateur authentifié requis ──────────────────────────────
    const ctx = getOrInitContext(req);
    if (ctx.userId === null) {
      // Pas de notion d'idempotence user-scoped sur une route anonyme.
      return next.handle();
    }

    // ── 4. En-tête Idempotency-Key obligatoire ─────────────────────────
    const rawKey = req.headers['idempotency-key'];
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;
    if (
      typeof key !== 'string' ||
      key.length < KEY_MIN_LENGTH ||
      key.length > KEY_MAX_LENGTH
    ) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/idempotency-key-required',
        title: "Clé d'idempotence requise",
        status: 400,
        detail: `L'en-tête Idempotency-Key est obligatoire (${KEY_MIN_LENGTH}-${KEY_MAX_LENGTH} caractères).`,
      });
    }

    // ── 5. Empreinte canonique ─────────────────────────────────────────
    const fingerprint = this.fingerprint(req, ctx.userId);

    // ── 6. Réserve la clé ──────────────────────────────────────────────
    const reserved = await this.reserve(
      ctx.userId,
      ctx.organizationIds,
      key,
      fingerprint,
    );

    if (!reserved) {
      // Clé déjà existante : soit replay, soit conflit.
      const existing = await this.lookup(ctx.userId, ctx.organizationIds, key);

      if (!existing) {
        // Course : la clé a expiré entre reserve et lookup → on procède.
        return this.runAndComplete(ctx, res, next, ctx.userId, key);
      }

      if (existing.request_fingerprint !== fingerprint) {
        throw new ConflictException({
          type: 'https://guc.cm/errors/idempotency-key-reuse',
          title: "Clé d'idempotence réutilisée",
          status: 409,
          detail:
            'Cette clé a déjà été utilisée avec un contenu différent. ' +
            'Utilisez une nouvelle clé pour cette requête.',
        });
      }

      if (existing.response_status === null) {
        // Requête en cours avec la même clé.
        throw new ConflictException({
          type: 'https://guc.cm/errors/idempotency-key-in-flight',
          title: 'Requête déjà en cours',
          status: 409,
          detail:
            'Une requête avec la même clé est déjà en cours de traitement. ' +
            'Réessayez dans quelques instants.',
        });
      }

      // Replay : renvoie la réponse mémorisée.
      this.logger.debug(
        `Replay idempotent (user=${ctx.userId}, key=${key}, status=${existing.response_status})`,
      );
      res.status(existing.response_status);
      return of(existing.response_body);
    }

    // ── 7. Réservation réussie → exécute et complète ───────────────────
    return this.runAndComplete(ctx, res, next, ctx.userId, key);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute le handler puis enregistre la réponse dans la clé réservée.
   *
   * `mergeMap` garantit que la sauvegarde est terminée AVANT que la
   * réponse ne soit envoyée au client — condition nécessaire pour qu'un
   * retry immédiat voie la réponse mémorisée.
   */
  private runAndComplete(
    ctx: ReturnType<typeof getOrInitContext>,
    res: Response,
    next: CallHandler,
    userId: string,
    key: string,
  ): Observable<unknown> {
    return next.handle().pipe(
      mergeMap(async (body) => {
        await this.complete(
          userId,
          ctx.organizationIds,
          key,
          res.statusCode,
          body,
        );
        return body;
      }),
    );
  }

  /**
   * Calcule l'empreinte SHA-256 (hex) du body + method + path + userId.
   *
   * Le body est sérialisé en JSON canonique (clés triées) pour que deux
   * requêtes sémantiquement identiques produisent la même empreinte.
   */
  private fingerprint(req: Request, userId: string): string {
    const canonicalBody = this.canonicalJSON(req.body ?? null);
    const payload = `${req.method}|${req.path}|${userId}|${canonicalBody}`;
    return createHash('sha256').update(payload, 'utf-8').digest('hex');
  }

  /**
   * Sérialise une valeur en JSON canonique (clés d'objet triées).
   *
   * Sans cela, `{a:1,b:2}` et `{b:2,a:1}` produiraient des empreintes
   * différentes → réutilisation légitime rejetée à tort.
   */
  private canonicalJSON(value: unknown): string {
    if (value === null || typeof value !== 'object') {
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) {
      return `[${value.map((v) => this.canonicalJSON(v)).join(',')}]`;
    }
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const entries = keys.map(
      (k) => `${JSON.stringify(k)}:${this.canonicalJSON(obj[k])}`,
    );
    return `{${entries.join(',')}}`;
  }

  /**
   * Tente de réserver la clé (INSERT avec ON CONFLICT DO NOTHING).
   *
   * @returns `true` si la clé a été réservée (nouvelle ou expirée),
   *          `false` si une entrée non expirée existe déjà.
   */
  private async reserve(
    userId: string,
    organizationIds: string[],
    key: string,
    fingerprint: string,
  ): Promise<boolean> {
    return this.runner.run({ userId, organizationIds }, async (q) => {
      // Purge opportuniste : une clé expirée est traitée comme absente.
      await q.query(
        `DELETE FROM api_idempotency_keys
          WHERE user_id = $1 AND idempotency_key = $2 AND expires_at <= now()`,
        [userId, key],
      );
      const { rowCount } = await q.query(
        `INSERT INTO api_idempotency_keys
           (user_id, idempotency_key, request_fingerprint,
            response_status, response_body, expires_at)
         VALUES ($1, $2, $3, NULL, NULL, now() + ($4 || ' hours')::interval)
         ON CONFLICT (user_id, idempotency_key) DO NOTHING`,
        [userId, key, fingerprint, TTL_HOURS],
      );
      return rowCount === 1;
    });
  }

  /**
   * Charge l'entrée existante (hors clés expirées).
   */
  private async lookup(
    userId: string,
    organizationIds: string[],
    key: string,
  ): Promise<IdempotencyRow | null> {
    return this.runner.run({ userId, organizationIds }, async (q) => {
      const { rows } = await q.query<IdempotencyRow>(
        `SELECT request_fingerprint, response_status, response_body
           FROM api_idempotency_keys
          WHERE user_id = $1 AND idempotency_key = $2 AND expires_at > now()
          LIMIT 1`,
        [userId, key],
      );
      return rows[0] ?? null;
    });
  }

  /**
   * Enregistre la réponse dans la clé réservée.
   *
   * Best-effort : un échec ici (rare) provoquerait un `409 in-flight` au
   * prochain retry avec la même clé — acceptable mais loggué.
   */
  private async complete(
    userId: string,
    organizationIds: string[],
    key: string,
    status: number,
    body: unknown,
  ): Promise<void> {
    try {
      await this.runner.run({ userId, organizationIds }, async (q) => {
        await q.query(
          `UPDATE api_idempotency_keys
              SET response_status = $1, response_body = $2::jsonb
            WHERE user_id = $3 AND idempotency_key = $4
              AND response_status IS NULL`,
          [status, JSON.stringify(body ?? null), userId, key],
        );
      });
    } catch (err) {
      this.logger.warn(
        `Enregistrement idempotence échoué (user=${userId}, key=${key}) : ${(err as Error).message}`,
      );
    }
  }
}
