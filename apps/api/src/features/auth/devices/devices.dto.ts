/**
 * Rôle : Schémas Zod (validation runtime) + DTO class-validator (OpenAPI)
 * de la table `devices`. Aucune logique métier — les CHECK de la base
 * restent la référence, ces schémas refusent plus tôt.
 *
 * Dépend de :
 *   - `zod`
 *   - `@nestjs/swagger`
 *   - `class-validator`
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Particularité : `devices` est **user-scoped** (FK `user_id`), pas
 * org-scoped. Aucun `organization_id`, aucun `row_version`, aucun
 * `updated_at` — seuls `created_at`, `last_seen_at`, `revoked_at`.
 *
 * À respecter :
 *   - `push_token_reference` n'est **jamais** exposé dans
 *     `DeviceResponseDto` (secret interne — vault key ou jeton opaque).
 *     Un booléen `pushEnabled` suffit au frontend.
 *   - `platform` : `web | android | ios | desktop` (CHECK
 *     `devices_platform_check`). **Immuable** après création — changer
 *     de plateforme = nouveau device (un mobile reste un mobile).
 *   - `label` : 0–120 caractères (CHECK `devices_label_check`).
 *   - `appVersion` : 0–40 caractères (CHECK `devices_app_version_check`).
 *   - **Limite** : `DEVICE_LIMIT_PER_USER` devices actifs par
 *     utilisateur (contrainte métier, pas DB — vérifiée dans
 *     `DevicesService.register()`).
 *   - **PATCH ≠ heartbeat** : `PATCH /:id` modifie la config ;
 *     `POST /:id/heartbeat` met à jour `last_seen_at`. Ne pas confondre
 *     les deux.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { z } from 'zod';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES PARTAGÉES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Plateformes supportées — alignées sur `devices_platform_check`
 * (migration 0001). Toute évolution du CHECK doit être répercutée ici.
 */
export const DEVICE_PLATFORMS = ['web', 'android', 'ios', 'desktop'] as const;
export type DevicePlatform = (typeof DEVICE_PLATFORMS)[number];

/**
 * Nombre maximal de devices **actifs** par utilisateur.
 *
 * Contrainte métier, pas contrainte DB. Justifications :
 *   - Empêche un client buggé (boucle de POST) de créer 1000 devices ;
 *   - Empêche un attaquant de spammer les notifications push ;
 *   - Aligne la liste UI sur une taille exploitable (pas de pagination
 *     nécessaire).
 *
 * À relever si un besoin légitime (kiosque, IoT) émerge.
 */
export const DEVICE_LIMIT_PER_USER = 10;

/** Longueur max du label (CHECK `devices_label_check`). */
const MAX_LABEL_LENGTH = 120;

/** Longueur max de `app_version` (CHECK `devices_app_version_check`). */
const MAX_APP_VERSION_LENGTH = 40;

/** Longueur max d'une référence push (choix interne — vault keys courtes). */
const MAX_PUSH_REFERENCE_LENGTH = 500;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD (source de vérité pour la validation runtime)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/me/devices`.
 *
 * Appelé par le client au démarrage / après login, ou à la première
 * ouverture d'un appareil neuf. Un même utilisateur peut avoir plusieurs
 * devices actifs (téléphone + tablette + navigateur).
 *
 * ⚠️ Pas d'upsert : si le client veut rafraîchir un device existant, il
 *    doit **stocker `id` localement** et utiliser `PATCH /v1/me/devices/:id`.
 *    Le `POST` crée toujours — la limite `DEVICE_LIMIT_PER_USER` protège
 *    contre l'abus.
 */
export const RegisterDeviceSchema = z
  .object({
    platform: z.enum(DEVICE_PLATFORMS),
    label: z
      .string()
      .trim()
      .max(MAX_LABEL_LENGTH, 'Libellé trop long (max 120 caractères)')
      .optional(),
    appVersion: z
      .string()
      .trim()
      .max(MAX_APP_VERSION_LENGTH, 'Version trop longue (max 40 caractères)')
      .optional(),
    pushTokenReference: z
      .string()
      .trim()
      .min(1)
      .max(MAX_PUSH_REFERENCE_LENGTH)
      .optional(),
  })
  .strict();

export type RegisterDeviceDto = z.infer<typeof RegisterDeviceSchema>;

/**
 * Corps de `PATCH /v1/me/devices/:id`.
 *
 * Permet de :
 *   - mettre à jour le libellé (`label`)
 *   - mettre à jour la version (`appVersion`)
 *   - rafraîchir ou effacer la référence push (`pushTokenReference`)
 *
 * ⚠️ **`last_seen_at` n'est PAS bumpé par PATCH** — utiliser
 *    `POST /:id/heartbeat` pour signaler une activité. Changer un
 *    libellé n'est pas une activité.
 *
 * ⚠️ **`platform` n'est PAS modifiable** — un mobile reste un mobile.
 *    Changer de plateforme = nouveau device.
 *
 * Passer `null` sur un champ efface la colonne (utile pour retirer la
 * référence push sans supprimer le device).
 */
export const UpdateDeviceSchema = z
  .object({
    label: z.string().trim().max(MAX_LABEL_LENGTH).nullable().optional(),
    appVersion: z
      .string()
      .trim()
      .max(MAX_APP_VERSION_LENGTH)
      .nullable()
      .optional(),
    pushTokenReference: z
      .string()
      .trim()
      .min(1)
      .max(MAX_PUSH_REFERENCE_LENGTH)
      .nullable()
      .optional(),
  })
  .strict();

export type UpdateDeviceDto = z.infer<typeof UpdateDeviceSchema>;

/**
 * Corps de `POST /v1/me/devices/:id/heartbeat`.
 *
 * Signal d'activité (à envoyer au démarrage d'app ou au retour au
 * premier plan). Sans body, le serveur met simplement
 * `last_seen_at = now()` (throttlé à 1 min côté repository).
 *
 * `appVersion` est optionnel — si fourni ET différent de la valeur
 * stockée, il est mis à jour dans le même appel (le client n'a pas
 * besoin d'un PATCH séparé).
 */
export const HeartbeatDeviceSchema = z
  .object({
    appVersion: z.string().trim().max(MAX_APP_VERSION_LENGTH).optional(),
  })
  .strict();

export type HeartbeatDeviceDto = z.infer<typeof HeartbeatDeviceSchema>;

/**
 * Corps de `DELETE /v1/me/devices/:id`.
 */
export const RevokeDeviceSchema = z
  .object({
    reason: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export type RevokeDeviceDto = z.infer<typeof RevokeDeviceSchema>;

/**
 * Corps de `DELETE /v1/me/devices` (bulk — « tout révoquer sauf le
 * device courant »).
 *
 * Le device courant est déduit de `ctx.sessionId` (session qui émet la
 * requête). Si cette session n'a pas de `device_id` associé, l'appel
 * échoue avec 400 `auth.device_current_unknown` — impossible de
 * savoir quel device exclure.
 */
export const RevokeAllExceptCurrentSchema = z
  .object({
    reason: z.string().trim().min(3).max(200).optional(),
  })
  .strict();

export type RevokeAllExceptCurrentDto = z.infer<
  typeof RevokeAllExceptCurrentSchema
>;

/**
 * Filtre de `GET /v1/me/devices`.
 */
export const ListDevicesQuerySchema = z
  .object({
    includeRevoked: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
    platform: z.enum(DEVICE_PLATFORMS).optional(),
  })
  .strict();

export type ListDevicesQuery = z.infer<typeof ListDevicesQuerySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs (uniquement pour OpenAPI)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse publique d'un appareil.
 *
 * ⚠️ Ne contient AUCUN champ sensible : pas de `pushTokenReference`.
 *    Un booléen `pushEnabled` indique si des push sont configurées.
 */
export class DeviceResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: DEVICE_PLATFORMS, example: 'android' })
  platform!: DevicePlatform;

  @ApiPropertyOptional({ nullable: true, example: 'Téléphone perso' })
  label!: string | null;

  @ApiPropertyOptional({ nullable: true, example: '1.4.2' })
  appVersion!: string | null;

  @ApiProperty({
    description: 'Vrai si une référence push est associée à ce device.',
  })
  pushEnabled!: boolean;

  @ApiProperty({
    description:
      'Vrai si ce device est celui de la session qui émet la requête. ' +
      'Permet au frontend de distinguer « cet appareil » des autres. ' +
      'Toujours `false` si la session courante n’a pas de device associé.',
    example: false,
  })
  isCurrent!: boolean;

  @ApiProperty({
    description: 'Nombre de sessions actives (non révoquées) sur ce device.',
    example: 2,
  })
  activeSessionsCount!: number;

  @ApiProperty({
    description:
      'Âge en jours du device (depuis `created_at`). Indicateur de ' +
      'vétusté affiché par le frontend.',
    example: 45,
  })
  ageInDays!: number;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  lastSeenAt!: string;

  @ApiProperty({ nullable: true, format: 'date-time' })
  revokedAt!: string | null;
}

/**
 * Réponse de `DELETE /v1/me/devices` (bulk).
 */
export class RevokeAllResponseDto {
  @ApiProperty({
    description: 'Nombre de devices révoqués (hors device courant).',
    example: 3,
  })
  revokedDevices!: number;

  @ApiProperty({
    description: 'Nombre de sessions révoquées en cascade.',
    example: 5,
  })
  revokedSessions!: number;
}

/**
 * Corps de `POST /v1/me/devices` (OpenAPI).
 */
export class RegisterDeviceRequest {
  @ApiProperty({
    enum: DEVICE_PLATFORMS,
    example: 'android',
    description: 'Plateforme — non modifiable après création.',
  })
  @IsIn(DEVICE_PLATFORMS, { message: 'Plateforme invalide' })
  platform!: DevicePlatform;

  @ApiPropertyOptional({
    description: 'Libellé du device (max 120 caractères).',
    example: 'Téléphone perso',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({
    description: "Version de l'application cliente.",
    example: '1.4.2',
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string;

  @ApiPropertyOptional({
    description:
      'Référence opaque vers le jeton push. En production : clé de ' +
      'coffre (`vault://fcm/…`). Jamais le jeton en clair.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  pushTokenReference?: string;
}

/**
 * Corps de `PATCH /v1/me/devices/:id` (OpenAPI).
 */
export class UpdateDeviceRequest {
  @ApiPropertyOptional({
    description: 'Libellé (null pour effacer).',
    example: 'Téléphone perso',
    maxLength: 120,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string | null;

  @ApiPropertyOptional({
    description: "Version de l'app (null pour effacer).",
    example: '1.5.0',
    maxLength: 40,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string | null;

  @ApiPropertyOptional({
    description: 'Référence push (null pour désactiver).',
    maxLength: 500,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  pushTokenReference?: string | null;
}

/**
 * Corps de `POST /v1/me/devices/:id/heartbeat` (OpenAPI).
 */
export class HeartbeatDeviceRequest {
  @ApiPropertyOptional({
    description:
      'Version applicative constatée (si différente de la version enregistrée).',
    example: '1.5.1',
    maxLength: 40,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  appVersion?: string;
}

/**
 * Corps de `DELETE /v1/me/devices/:id` (OpenAPI).
 */
export class RevokeDeviceRequest {
  @ApiPropertyOptional({
    description: 'Motif (journalisé dans `revocation_reason`).',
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

/**
 * Corps de `DELETE /v1/me/devices` (bulk — OpenAPI).
 */
export class RevokeAllExceptCurrentRequest {
  @ApiPropertyOptional({
    description: 'Motif (journalisé dans `revocation_reason`).',
    example: 'Perte de plusieurs appareils',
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
 * Filtre de `GET /v1/me/devices` (OpenAPI).
 */
export class ListDevicesQueryDto {
  @ApiPropertyOptional({
    description: 'Inclure les devices révoqués (historique).',
    example: 'false',
  })
  @IsOptional()
  @IsBooleanString()
  includeRevoked?: string;

  @ApiPropertyOptional({
    description: 'Filtrer par plateforme.',
    enum: DEVICE_PLATFORMS,
  })
  @IsOptional()
  @IsIn(DEVICE_PLATFORMS)
  platform?: DevicePlatform;
}
