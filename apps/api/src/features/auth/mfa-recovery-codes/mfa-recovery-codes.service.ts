/**
 * Rôle : Règles métier de `mfa_recovery_codes` : génération d'un lot de
 * 10 codes (hashés HMAC-SHA256), vérification + consommation d'un code,
 * comptage des restants, purge.
 *
 * Ne fait aucun SQL — toutes les requêtes passent par
 * `MfaRecoveryCodesRepository`.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/mfa-recovery-codes/mfa-recovery-codes.repository.ts`
 *   - `apps/api/src/config/configuration.ts` (`fastapi.hmacSecret`)
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `mfa_recovery_codes` (délégué au repo).
 *
 * À implémenter :
 *   - `generateForUser(ctx, userId)` → `string[]` (codes en clair, one-shot)
 *   - `verifyAndConsume(ctx, userId, code)` → `true` si consommé
 *   - `listForUser(ctx, userId)` → `RecoveryCodesListResponseDto`
 *   - `countRemaining(ctx, userId)` → nombre
 *   - `deleteAllForUser(ctx, userId)` → nombre supprimé
 *   - `deleteExpired(ctx, before)` → nombre (worker)
 *
 * À respecter :
 *   - **10 codes par génération** (`RECOVERY_CODE_COUNT`).
 *   - **Format `XXXXX-XXXXX`** (10 caractères + tiret), alphabet
 *     `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (sans 0/O/1/I/L pour éviter
 *     les erreurs de saisie).
 *   - **Hash HMAC-SHA256** (clé = `SERVICE_HMAC_SECRET`) — jamais de
 *     SHA-256 pur : un attaquant qui vole la DB ne peut pas
 *     brute-forcer 10^10 codes sans la clé.
 *   - **Codes en clair jamais persistés** — seulement le hash.
 *   - **`generateForUser` supprime les anciens codes** avant d'insérer
 *     les nouveaux (régénération atomique au niveau logique).
 *   - **`verifyAndConsume`** : normalise le code (uppercase, retire
 *     les espaces), hash, cherche, marque utilisé. Atomique via
 *     `markUsed`.
 *   - Codes insérés **en batch** (1 INSERT pour 10 lignes).
 *   - **Erreurs** : `BadRequestException` (`auth.recovery_code_invalid`)
 *     si code introuvable ou déjà utilisé (on ne distingue pas — sinon
 *     un attaquant pourrait énumérer les codes déjà utilisés).
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt } from 'node:crypto';

import type { AppConfiguration } from '../../../config/configuration';
import type { TenantContext } from '../../../database/tenant-context';
import {
  RECOVERY_CODE_ALPHABET,
  RECOVERY_CODE_COUNT,
  type RecoveryCodesListResponseDto,
} from './mfa-recovery-codes.dto';
import { MfaRecoveryCodesRepository } from './mfa-recovery-codes.repository';

/** Longueur d'une moitié de code (5 caractères). */
const HALF = 5;

/** Longueur totale sans le tiret (10). */
const TOTAL = HALF * 2;

@Injectable()
export class MfaRecoveryCodesService {
  private readonly logger = new Logger(MfaRecoveryCodesService.name);
  private readonly hmacSecret: string;

  constructor(
    private readonly repo: MfaRecoveryCodesRepository,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.hmacSecret = config.get('fastapi.hmacSecret', { infer: true });
    if (!this.hmacSecret || this.hmacSecret.length < 32) {
      throw new Error(
        '[mfa-recovery-codes] SERVICE_HMAC_SECRET absent ou < 32 caractères.',
      );
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GÉNÉRATION
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Génère un nouveau lot de 10 codes de secours pour un utilisateur.
   *
   * ⚠️ **Appelée uniquement lors de l'enrôlement TOTP** ou d'une
   * régénération explicite. Les anciens codes sont supprimés (les codes
   * non utilisés ne sont plus valides).
   *
   * @returns Les 10 codes en clair, à afficher à l'utilisateur UNE SEULE
   *          FOIS. Le caller doit les transmettre au client sans les
   *          persister.
   */
  async generateForUser(ctx: TenantContext, userId: string): Promise<string[]> {
    // 1. Purge des anciens codes (utilisés ou non).
    await this.repo.deleteAllForUser(ctx, userId);

    // 2. Génère 10 codes en clair.
    const plaintextCodes = Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      this.generateOneCode(),
    );

    // 3. Hash HMAC-SHA256 pour stockage.
    const codeHashes = plaintextCodes.map((code) => this.hashCode(code));

    // 4. INSERT batch.
    const inserted = await this.repo.batchInsert(ctx, userId, codeHashes);
    if (inserted !== codeHashes.length) {
      throw new Error(
        `mfa_recovery_codes: attendu ${codeHashes.length} lignes insérées, obtenu ${inserted}`,
      );
    }

    this.logger.log(
      `Codes de secours régénérés (user=${userId}, count=${inserted})`,
    );

    return plaintextCodes;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VÉRIFICATION
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie un code de secours et le marque utilisé.
   *
   * Atomique : si `markUsed` retourne `false` (course ou code déjà
   * consommé), on rejette quand même — un code de secours est à usage
   * unique strict.
   *
   * @param ctx  Contexte tenant
   * @param userId UUID de l'utilisateur
   * @param code Code au format `XXXXX-XXXXX` (casse et espaces tolérés)
   * @returns `true` si le code est valide et vient d'être consommé
   * @throws BadRequestException si le code est invalide/épuisé/inconnu
   */
  async verifyAndConsume(
    ctx: TenantContext,
    userId: string,
    code: string,
  ): Promise<true> {
    const normalized = code.trim().toUpperCase();
    const codeHash = this.hashCode(normalized);

    const row = await this.repo.findUnusedByUserAndHash(ctx, userId, codeHash);
    if (!row) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-recovery-code-invalid',
        title: 'Code de secours invalide',
        status: 400,
        detail: 'Ce code de secours est incorrect, déjà utilisé, ou inconnu.',
        code: 'auth.recovery_code_invalid',
      });
    }

    const consumed = await this.repo.markUsed(ctx, row.id);
    if (!consumed) {
      // Course : deux requêtes concurrentes avec le même code.
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-recovery-code-invalid',
        title: 'Code de secours invalide',
        status: 400,
        detail: 'Ce code de secours vient d’être utilisé.',
        code: 'auth.recovery_code_invalid',
      });
    }

    this.logger.log(
      `Code de secours consommé (user=${userId}, code_id=${row.id})`,
    );

    return true;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne la liste des codes de secours d'un utilisateur (métadonnées
   * uniquement — jamais le code en clair).
   */
  async listForUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<RecoveryCodesListResponseDto> {
    const rows = await this.repo.listByUser(ctx, userId);
    const remaining = rows.filter((r) => r.usedAt === null).length;
    return {
      remaining,
      total: rows.length,
      codes: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        usedAt: r.usedAt?.toISOString() ?? null,
      })),
    };
  }

  /**
   * Compte les codes restants (non utilisés).
   */
  async countRemaining(ctx: TenantContext, userId: string): Promise<number> {
    return this.repo.countUnusedByUser(ctx, userId);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PURGE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Supprime tous les codes d'un utilisateur. Appelée à la révocation du
   * facteur TOTP.
   */
  async deleteAllForUser(ctx: TenantContext, userId: string): Promise<number> {
    return this.repo.deleteAllForUser(ctx, userId);
  }

  /**
   * Supprime les codes utilisés ou expirés avant `before` (worker
   * `expiry-purger`).
   */
  async deleteExpired(ctx: TenantContext, before: Date): Promise<number> {
    return this.repo.deleteExpired(ctx, before);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Génère un code `XXXXX-XXXXX` (10 chars + tiret).
   *
   * `crypto.randomInt` garantit une distribution uniforme sur l'alphabet
   * (23 caractères ; `randomInt(0, 23)` biais zéro).
   */
  private generateOneCode(): string {
    let raw = '';
    for (let i = 0; i < TOTAL; i++) {
      raw +=
        RECOVERY_CODE_ALPHABET[randomInt(0, RECOVERY_CODE_ALPHABET.length)];
    }
    return `${raw.slice(0, HALF)}-${raw.slice(HALF)}`;
  }

  /**
   * Hash HMAC-SHA256 hexadécimal du code normalisé (uppercase, sans
   * espaces).
   *
   * ⚠️ HMAC (et non SHA-256 pur) : un attaquant avec accès à la DB ne
   * peut pas pré-calculer les hashes des ~10^15 codes possibles sans
   * `SERVICE_HMAC_SECRET`.
   */
  private hashCode(code: string): string {
    return createHmac('sha256', this.hmacSecret)
      .update(code.toUpperCase())
      .digest('hex');
  }
}
