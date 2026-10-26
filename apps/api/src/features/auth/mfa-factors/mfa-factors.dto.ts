/**
 * Rôle : Schémas Zod (validation runtime) + DTO class-validator (OpenAPI)
 * de la table `mfa_factors`. Aucune logique métier — les CHECK de la
 * base restent la référence, ces schémas refusent plus tôt.
 *
 * Dépend de :
 *   - `zod`
 *   - `@nestjs/swagger`
 *   - `class-validator`
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Particularité : `mfa_factors` est **user-scoped** (FK `user_id`), pas
 * org-scoped. Chaque utilisateur gère ses propres facteurs via
 * `/v1/me/mfa/factors`. Pas de `organization_id`, pas de `row_version`,
 * pas de `updated_at`.
 *
 * À respecter :
 *   - Ne JAMAIS exposer `secret_reference` (secret TOTP) ni `credential_id`
 *     dans un schéma de sortie.
 *   - Ne JAMAIS autoriser l'écriture directe de `id`, `user_id`,
 *     `confirmed_at`, `last_used_at`, `created_at`, `revoked_at` —
 *     colonnes gérées par le serveur.
 *   - Seul `kind = 'totp'` est implémenté en Phase 3. `sms`, `email`,
 *     `webauthn` sont réservés (schéma accepté mais service les refuse).
 *   - `label` : 1–120 caractères (contrainte `mfa_factors_label_check`).
 *   - Contrainte `mfa_factors_one_totp_key` : un seul TOTP actif par
 *     utilisateur — le service refuse le second enrôlement tant que le
 *     premier n'est pas révoqué.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES PARTAGÉES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Types de facteur MFA — alignés sur `mfa_factors_kind_check`
 * (migration 0001). `totp` est le seul implémenté en Phase 3.
 */
export const MFA_KINDS = ['totp', 'sms', 'email', 'webauthn'] as const;
export type MfaKind = (typeof MFA_KINDS)[number];

/**
 * Types effectivement supportés par le service en Phase 3.
 * Toute évolution doit être répercutée ici ET dans `MfaFactorsService`.
 */
export const SUPPORTED_MFA_KINDS: readonly MfaKind[] = ['totp'];

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD (source de vérité pour la validation runtime)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/me/mfa/factors` — enrôlement d'un facteur TOTP.
 *
 * `kind` n'est PAS exposé : l'endpoint est dédié au TOTP (les autres
 * kinds auront leurs endpoints dédiés quand ils seront implémentés).
 */
export const EnrollTotpSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1)
      .max(120, 'Libellé trop long (max 120 caractères)')
      .optional(),
  })
  .strict();

export type EnrollTotpDto = z.infer<typeof EnrollTotpSchema>;

/**
 * Corps de `POST /v1/me/mfa/factors/:id/confirm` — confirmation du
 * premier code TOTP généré par l'authenticator mobile.
 *
 * Le secret a été renvoyé lors de l'enrôlement ; l'utilisateur a scanné
 * le QR, l'authenticator a généré un code, et l'utilisateur le saisit
 * ici pour prouver qu'il a bien enrôlé le facteur.
 */
export const ConfirmTotpSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[0-9]{6}$/, 'Code à 6 chiffres requis'),
  })
  .strict();

export type ConfirmTotpDto = z.infer<typeof ConfirmTotpSchema>;

/**
 * Corps de `DELETE /v1/me/mfa/factors/:id` — révocation d'un facteur.
 *
 * Si le facteur révoqué est TOTP, ses codes de secours restants sont
 * supprimés dans la même transaction.
 */
export const RevokeMfaFactorSchema = z
  .object({
    reason: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export type RevokeMfaFactorDto = z.infer<typeof RevokeMfaFactorSchema>;

/**
 * Filtre de `GET /v1/me/mfa/factors`.
 */
export const ListMfaFactorsQuerySchema = z
  .object({
    includeRevoked: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
  })
  .strict();

export type ListMfaFactorsQuery = z.infer<typeof ListMfaFactorsQuerySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs (uniquement pour OpenAPI)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'un facteur MFA.
 *
 * ⚠️ Ne contient AUCUN champ sensible : pas de `secret_reference`,
 * pas de `credential_id`.
 */
export class MfaFactorResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: MFA_KINDS, example: 'totp' })
  kind!: MfaKind;

  @ApiPropertyOptional({ nullable: true, example: 'Google Authenticator' })
  label!: string | null;

  @ApiProperty({
    nullable: true,
    format: 'date-time',
    description:
      'Date de confirmation. `null` = enrôlement en cours, pas encore validé par un premier code.',
  })
  confirmedAt!: string | null;

  @ApiProperty({ nullable: true, format: 'date-time' })
  lastUsedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ nullable: true, format: 'date-time' })
  revokedAt!: string | null;
}

/**
 * Corps de `POST /v1/me/mfa/factors`.
 */
export class EnrollTotpRequest {
  @ApiPropertyOptional({
    description:
      'Libellé du facteur (affiché dans la liste des facteurs). ' +
      'Ex. « Google Authenticator », « 1Password ».',
    example: 'Google Authenticator',
    minLength: 1,
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label?: string;
}

/**
 * Réponse de `POST /v1/me/mfa/factors` — enrôlement d'un facteur TOTP.
 *
 * ⚠️ `secret` et `recoveryCodes` ne sont renvoyés qu'UNE SEULE FOIS, à
 * l'enrôlement. Le client doit les afficher à l'utilisateur (QR code +
 * codes de secours) avant que l'utilisateur ne confirme.
 */
export class EnrollTotpResponseDto {
  @ApiProperty({ format: 'uuid' })
  factorId!: string;

  @ApiProperty({
    description: 'URI otpauth:// à convertir en QR code par le frontend.',
    example: 'otpauth://totp/GUC:amina%40example.cm?secret=…&issuer=GUC&…',
  })
  otpauthUri!: string;

  @ApiProperty({
    description:
      'Secret base32 — à afficher uniquement sous forme de QR code. ' +
      'Jamais loggé, jamais stocké côté client au-delà de la session.',
    example: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
  })
  secret!: string;

  @ApiProperty({
    description:
      'Codes de secours à usage unique — affichés une seule fois, ' +
      "l'utilisateur doit les conserver hors ligne.",
    example: ['A1B2C-3D4E5', 'F6G7H-8J9K0'],
    type: [String],
  })
  recoveryCodes!: string[];
}

/**
 * Corps de `POST /v1/me/mfa/factors/:id/confirm`.
 */
export class ConfirmTotpRequest {
  @ApiProperty({
    description: 'Code TOTP à 6 chiffres généré par l’authenticator.',
    example: '482913',
    pattern: '^[0-9]{6}$',
  })
  @IsString()
  code!: string;
}

/**
 * Corps de `DELETE /v1/me/mfa/factors/:id`.
 */
export class RevokeMfaFactorRequest {
  @ApiPropertyOptional({
    description: 'Motif (journalisé dans `audit_events`).',
    example: 'Téléphone perdu',
    minLength: 3,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason?: string;
}
