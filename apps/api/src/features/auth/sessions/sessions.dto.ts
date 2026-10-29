/**
 * Rôle : Schémas Zod (validation runtime) + DTO class-validator (OpenAPI)
 * de la table `user_sessions`. Aucune logique métier — les CHECK de la
 * base restent la référence, ces schémas refusent plus tôt.
 *
 * Dépend de :
 *   - `zod` (validation runtime — source unique de vérité)
 *   - `@nestjs/swagger` (ApiProperty pour OpenAPI)
 *   - `class-validator` (validation déclarative pour @ApiBody)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - Ne JAMAIS exposer `token_hash` dans un schéma de sortie (secret).
 *   - Ne JAMAIS autoriser l'écriture de `user_id`, `token_hash`,
 *     `created_at`, `expires_at` depuis un body HTTP — ces colonnes sont
 *     gérées par le serveur (via `LoginUseCase` + `SessionTokenService`).
 *   - `ip_address` et `user_agent` ne sont jamais fournis par le client ;
 *     ils sont extraits de la requête HTTP par le `LoginUseCase`.
 *   - `includeRevoked` accepte booléen ou 'true'/'false' (query string).
 *
 * Migrations d'origine : 0002_identity
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD (source de vérité pour la validation runtime)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Filtre de `GET /v1/me/sessions`.
 *
 * `includeRevoked` permet de voir l'historique complet des sessions
 * (utile pour l'audit « d'où ai-je été connecté ? »). Défaut : seulement
 * les sessions actives (non révoquées ET non expirées — l'expiration
 * est vérifiée côté SQL).
 */
export const ListSessionsQuerySchema = z
  .object({
    includeRevoked: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
  })
  .strict();

export type ListSessionsQuery = z.infer<typeof ListSessionsQuerySchema>;

/**
 * Corps de `DELETE /v1/me/sessions/:id` et `DELETE /v1/me/sessions`.
 *
 * Le motif est facultatif mais journalisé dans `revocation_reason` pour
 * l'audit (`audit_events`).
 */
export const RevokeSessionSchema = z
  .object({
    reason: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export type RevokeSessionDto = z.infer<typeof RevokeSessionSchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs (OpenAPI uniquement)
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces classes NE SONT PAS utilisées pour la validation runtime. Le
// `ZodValidationPipe` valide avec les schémas Zod ci-dessus. Les classes
// n'existent que pour `@ApiBody` / `@ApiResponse` et la génération OpenAPI.

/**
 * Réponse publique d'une session — **sans `token_hash`**.
 *
 * `isCurrent` est calculé côté service à partir du `sessionId` porté
 * par le `RequestContext` : il permet au frontend de distinguer la
 * session courante des autres (et d'empêcher un « logout de cette
 * session » accidentel).
 */
export class SessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ nullable: true, example: '203.0.113.7' })
  ipAddress!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Mozilla/5.0 (Macintosh…)' })
  userAgent!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  lastSeenAt!: string;

  @ApiProperty({ format: 'date-time' })
  expiresAt!: string;

  @ApiProperty({ nullable: true, format: 'date-time' })
  revokedAt!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'user_logout' })
  revocationReason!: string | null;

  @ApiPropertyOptional({ nullable: true, format: 'uuid' })
  deviceId!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    format: 'uuid',
    description:
      'Organisation d’où provient la session (login via `<slug>.guc.cm`). ' +
      'Purement informatif — n’accorde aucun droit.',
  })
  organizationId!: string | null;

  @ApiProperty({ description: 'Vrai pour la session qui a émis la requête.' })
  isCurrent!: boolean;
}

/**
 * Corps optionnel des deux endpoints de révocation.
 */
export class RevokeSessionRequest {
  @ApiPropertyOptional({
    description: 'Motif journalisé dans `user_sessions.revocation_reason`.',
    example: 'user_logout_other_devices',
    minLength: 3,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason?: string;
}

/**
 * Filtre de liste — uniquement pour la doc OpenAPI.
 */
export class ListSessionsQueryDto {
  @ApiPropertyOptional({
    description: 'Inclure les sessions révoquées (historique). Défaut : false.',
    example: 'false',
  })
  @IsOptional()
  @IsBooleanString()
  includeRevoked?: string;
}
