/**
 * Rôle : Schémas Zod (validation runtime) + DTO class-validator (OpenAPI)
 * de la table `mfa_recovery_codes`. Aucune logique métier.
 *
 * Dépend de :
 *   - `zod`
 *   - `@nestjs/swagger`
 *   - `class-validator`
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Particularité : `mfa_recovery_codes` est **user-scoped** et
 * **append-only** (seul `used_at` est mutable). Aucun `organization_id`,
 * aucun `updated_at`, aucun `row_version`.
 *
 * À respecter :
 *   - Ne JAMAIS exposer `code_hash` (secret) dans un schéma de sortie.
 *   - Ne JAMAIS exposer le code en clair APRÈS la génération initiale —
 *     il n'est retourné qu'UNE SEULE FOIS par `regenerate()`.
 *   - La liste ne renvoie que des métadonnées (id, createdAt, usedAt).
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
 * Nombre de codes générés à chaque (ré)génération.
 *
 * 10 = standard (GitHub, Google, AWS). Le formulaire affiche les 10 codes
 * sur une seule page, à imprimer/sauvegarder une fois.
 */
export const RECOVERY_CODE_COUNT = 10;

/**
 * Alphabet des codes : base32 sans ambiguïté (exclut 0/O/1/I/L pour
 * éviter les erreurs de saisie). Chaque code fait 10 caractères
 * (`xxxxx-xxxxx`).
 */
export const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/me/mfa/recovery-codes` — régénération.
 */
export const RegenerateRecoveryCodesSchema = z
  .object({
    reason: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export type RegenerateRecoveryCodesDto = z.infer<
  typeof RegenerateRecoveryCodesSchema
>;

/**
 * Corps de `POST /v1/auth/mfa/recovery` (login MFA par code de secours) —
 * utilisé quand l'utilisateur a perdu son authenticator.
 */
export const UseRecoveryCodeSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/,
        'Format attendu : XXXXX-XXXXX',
      ),
  })
  .strict();

export type UseRecoveryCodeDto = z.infer<typeof UseRecoveryCodeSchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs (OpenAPI uniquement)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Métadonnées publiques d'un code de secours (jamais le code en clair).
 */
export class RecoveryCodeMetadataDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ nullable: true, format: 'date-time' })
  usedAt!: string | null;
}

/**
 * Réponse de `GET /v1/me/mfa/recovery-codes` — liste des métadonnées.
 */
export class RecoveryCodesListResponseDto {
  @ApiProperty({
    description: 'Codes non utilisés restants.',
    example: 7,
  })
  remaining!: number;

  @ApiProperty({
    description: 'Nombre total de codes générés (utilisés + restants).',
    example: 10,
  })
  total!: number;

  @ApiProperty({ type: [RecoveryCodeMetadataDto] })
  codes!: RecoveryCodeMetadataDto[];
}

/**
 * Réponse de `POST /v1/me/mfa/recovery-codes` (régénération).
 *
 * ⚠️ Les codes en clair ne sont affichés qu'UNE SEULE FOIS ici.
 */
export class RegenerateRecoveryCodesResponseDto {
  @ApiProperty({
    description:
      'Nouveaux codes en clair — à afficher à l’utilisateur, à conserver ' +
      'hors ligne. Ne seront plus jamais récupérables.',
    example: ['A1B2C-3D4E5', 'F6G7H-8J9K0'],
    type: [String],
  })
  codes!: string[];
}

/**
 * Corps de `POST /v1/me/mfa/recovery-codes`.
 */
export class RegenerateRecoveryCodesRequest {
  @ApiPropertyOptional({
    description: 'Motif (journalisé dans `audit_events`).',
    example: 'Codes épuisés',
    minLength: 3,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason?: string;
}
