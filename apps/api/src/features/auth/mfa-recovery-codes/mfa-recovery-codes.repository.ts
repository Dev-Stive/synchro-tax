/**
 * Rôle : Dépôt SQL de `mfa_recovery_codes`. Seul point d'accès SQL à la
 * table. Toutes les requêtes passent par `TenantContextRunner` (RLS).
 *
 * ⚠️ Particularité : `mfa_recovery_codes` est **user-scoped** et
 * **append-only** (trigger `reject_mutation` sur UPDATE/DELETE — seul
 * `used_at` est toléré par le trigger). Aucune colonne `updated_at`,
 * `row_version` ni `organization_id`.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `mfa_recovery_codes`.
 *
 * À implémenter :
 *   - `listByUser(ctx, userId)` → rows avec `usedAt`
 *   - `countUnusedByUser(ctx, userId)` → nombre
 *   - `findUnusedByUserAndHash(ctx, userId, codeHash)` → row ou null
 *   - `batchInsert(ctx, userId, codeHashes)` → nombre inséré
 *   - `markUsed(ctx, id)` → booléen (false si déjà utilisé)
 *   - `deleteAllForUser(ctx, userId)` → nombre supprimé (purge)
 *   - `deleteExpired(ctx, before)` → nombre purgé (worker)
 *
 * À respecter :
 *   - Jamais d'interpolation : `$1`, `$2`, …
 *   - Ne JAMAIS exposer `code_hash` dans une réponse HTTP — le service
 *     la filtre avant sérialisation.
 *   - `markUsed()` doit être atomique (WHERE used_at IS NULL), pour
 *     résister à deux utilisations concurrentes du même code.
 *   - L'insertion est faite en batch (`INSERT ... VALUES (...), (...), …`)
 *     pour minimiser les round-trips (10 codes = 1 requête).
 *   - Le trigger `reject_mutation` protège contre un UPDATE/DELETE
 *     accidentel — `deleteAllForUser`/`deleteExpired` sont des DELETE
 *     ciblés qui passeront par une purge (à confirmer avec la migration
 *     0019 : si append-only strict, la suppression est réservée au
 *     worker avec un rôle DB dédié ; documenter).
 *
 * Migrations d'origine : 0002_identity, 0011_row_level_security,
 *   0019_channels_security
 */

import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Row d'un code de secours.
 *
 * ⚠️ Contient `codeHash` (nécessaire pour la vérification côté service,
 * jamais sérialisé en réponse HTTP).
 */
export interface RecoveryCodeRow {
  id: string;
  /** ⚠️ Sensible — ne jamais exposer. */
  codeHash: string;
  createdAt: Date;
  usedAt: Date | null;
}

/**
 * Colonnes sélectionnées pour les lectures publiques (sans `code_hash`).
 */
const SELECT_COLUMNS_PUBLIC = `
  id,
  created_at              AS "createdAt",
  used_at                 AS "usedAt",
  NULL::text              AS "codeHash"
`;

/**
 * Colonnes complètes (avec `code_hash`). Réservé à la vérification.
 */
const SELECT_COLUMNS_FULL = `
  id,
  code_hash               AS "codeHash",
  created_at              AS "createdAt",
  used_at                 AS "usedAt"
`;

@Injectable()
export class MfaRecoveryCodesRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste tous les codes d'un utilisateur (métadonnées uniquement).
   *
   * Tri : `created_at DESC, used_at NULLS FIRST` — les non-utilisés
   * d'abord.
   */
  async listByUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<RecoveryCodeRow[]> {
    return this.query<RecoveryCodeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS_PUBLIC}
         FROM mfa_recovery_codes
        WHERE user_id = $1
        ORDER BY used_at NULLS FIRST, created_at DESC`,
      [userId],
    );
  }

  /**
   * Compte les codes non utilisés d'un utilisateur.
   */
  async countUnusedByUser(ctx: TenantContext, userId: string): Promise<number> {
    const rows = await this.query<{ n: string }>(
      ctx,
      `SELECT COUNT(*)::text AS n
         FROM mfa_recovery_codes
        WHERE user_id = $1
          AND used_at IS NULL`,
      [userId],
    );
    return Number(rows[0]?.n ?? 0);
  }

  /**
   * Cherche un code non utilisé par son hash.
   *
   * Utilisé par `MfaRecoveryCodesService.verifyAndConsume()`. Retourne
   * le row avec `codeHash` (pour permettre la vérification du hash si
   * besoin — mais ici le hash est la clé de recherche, donc c'est un
   * simple lookup).
   */
  async findUnusedByUserAndHash(
    ctx: TenantContext,
    userId: string,
    codeHash: string,
  ): Promise<RecoveryCodeRow | null> {
    return this.queryOne<RecoveryCodeRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS_FULL}
         FROM mfa_recovery_codes
        WHERE user_id = $1
          AND code_hash = $2
          AND used_at IS NULL
        LIMIT 1`,
      [userId, codeHash],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Insère un lot de codes en une seule requête.
   *
   * @param codeHashes Tableau de hashes (longueur = `RECOVERY_CODE_COUNT`)
   * @returns Nombre de lignes insérées
   */
  async batchInsert(
    ctx: TenantContext,
    userId: string,
    codeHashes: readonly string[],
  ): Promise<number> {
    if (codeHashes.length === 0) return 0;

    // Construit ($1, $2), ($1, $3), … — $1 réutilisé pour userId.
    const placeholders = codeHashes.map((_, i) => `($1, $${i + 2})`).join(', ');

    return this.execute(
      ctx,
      `INSERT INTO mfa_recovery_codes (user_id, code_hash)
       VALUES ${placeholders}`,
      [userId, ...codeHashes],
    );
  }

  /**
   * Marque un code comme utilisé.
   *
   * Atomique : si déjà utilisé, `WHERE used_at IS NULL` renvoie 0 ligne
   * → retourne `false`. Deux utilisations concurrentes du même code
   * produisent un seul succès.
   */
  async markUsed(ctx: TenantContext, id: string): Promise<boolean> {
    const count = await this.execute(
      ctx,
      `UPDATE mfa_recovery_codes
          SET used_at = now()
        WHERE id = $1
          AND used_at IS NULL`,
      [id],
    );
    return count > 0;
  }

  /**
   * Supprime tous les codes d'un utilisateur.
   *
   * Utilisé à la révocation du facteur TOTP et lors d'une
   * régénération. La purge est autorisée par la politique DB (le
   * worker/API agit sur ses propres codes).
   */
  async deleteAllForUser(ctx: TenantContext, userId: string): Promise<number> {
    return this.execute(
      ctx,
      `DELETE FROM mfa_recovery_codes WHERE user_id = $1`,
      [userId],
    );
  }

  /**
   * Supprime les codes utilisés ou expirés avant `before` — réservé au
   * worker `expiry-purger`.
   */
  async deleteExpired(ctx: TenantContext, before: Date): Promise<number> {
    return this.execute(
      ctx,
      `DELETE FROM mfa_recovery_codes
        WHERE created_at < $1
          AND used_at IS NOT NULL`,
      [before],
    );
  }
}
