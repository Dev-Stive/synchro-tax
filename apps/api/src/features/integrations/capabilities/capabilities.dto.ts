/**
 * Contrats Zod/OpenAPI de la ressource plateforme
 * `integration_capabilities`.
 *
 * Une ligne relie une connexion existante à un type de capacité seedé et
 * configure le mode d'exécution, les délais, les reprises et le disjoncteur.
 * L'identifiant de connexion est toujours pris dans l'URI imbriquée; les
 * métadonnées de vérification demeurent en lecture seule.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

import {
  CAPABILITY_CODE_REGEX,
  CapabilityCodeSchema,
} from '../capability-types/capability-types.dto';
import type { ConnectionEnvironment } from '../connections/connections.dto';
import type { IntegrationMode } from '../../../integrations/adapter.js';

/** Valeurs persistées par l'enum PostgreSQL `integration_mode`. */
export const CAPABILITY_MODES = [
  'live',
  'sandbox',
  'assisted',
  'disabled',
] as const satisfies readonly IntegrationMode[];

/** Mode supporté par la capacité, cohérent avec le moteur d'adaptateurs. */
export type CapabilityMode = (typeof CAPABILITY_MODES)[number];

/** Champs réglables lors de la création ou de la modification d'une capacité. */
const mutableCapabilityFields = {
  /** Mode d'exécution; `disabled` est le mode initial le plus sûr. */
  mode: z.enum(CAPABILITY_MODES),
  /** Active ou non l'utilisation de cette capacité par le routeur. */
  isEnabled: z.boolean(),
  /** Délai maximal d'appel en millisecondes, conformément au CHECK SQL. */
  timeoutMs: z.number().int().min(500).max(120_000),
  /** Nombre de reprises autorisé par le moteur, de zéro à dix. */
  maxRetries: z.number().int().min(0).max(10),
  /** Nombre d'échecs consécutifs avant ouverture du disjoncteur. */
  breakerThreshold: z.number().int().min(1).max(32_767),
  /** Durée de refroidissement avant la prochaine sonde, en secondes. */
  breakerCooldownSeconds: z.number().int().min(1).max(2_147_483_647),
} satisfies z.ZodRawShape;

/**
 * Valide la charge de création et applique les valeurs par défaut alignées
 * sur le schéma `integration_capabilities`.
 *
 * Le contrôle de cohérence entre le mode et la connexion est effectué par le
 * service puis garanti à nouveau par le trigger PostgreSQL.
 */
export const CreateCapabilitySchema = z
  .object({
    capabilityCode: CapabilityCodeSchema,
    mode: mutableCapabilityFields.mode.default('disabled'),
    isEnabled: mutableCapabilityFields.isEnabled.default(false),
    timeoutMs: mutableCapabilityFields.timeoutMs.default(10_000),
    maxRetries: mutableCapabilityFields.maxRetries.default(3),
    breakerThreshold: mutableCapabilityFields.breakerThreshold.default(5),
    breakerCooldownSeconds:
      mutableCapabilityFields.breakerCooldownSeconds.default(60),
  })
  .strict()
  .refine(
    (capability) => !capability.isEnabled || capability.mode !== 'disabled',
    {
      path: ['mode'],
      message: 'An enabled capability cannot use the disabled mode',
    },
  );

/**
 * Valide un patch non vide. La cohérence du nouvel état est vérifiée par le
 * service sur le mode et l'état d'activation fusionnés avec la ligne courante.
 */
export const UpdateCapabilitySchema = z
  .object(mutableCapabilityFields)
  .partial()
  .strict()
  .refine((capability) => Object.keys(capability).length > 0, {
    message: 'At least one capability field must be supplied',
  });

/**
 * Paramètres de liste avec filtres exacts et pagination keyset par UUID.
 *
 * `integration_capabilities` ne possède pas de colonne temporelle; la clé
 * primaire UUID sert donc d'ordre total et stable pour le curseur.
 */
export const ListCapabilitiesQuerySchema = z
  .object({
    /** Taille de page entière, limitée pour maîtriser le coût de la requête. */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Curseur opaque de la dernière page, s'il y en a une. */
    cursor: z.string().min(1).max(2_000).optional(),
    /** Filtre par UUID de connexion. */
    connectionId: z.uuid().optional(),
    /** Filtre transverse par UUID du fournisseur. */
    providerId: z.uuid().optional(),
    /** Filtre exact par code de type de capacité. */
    capabilityCode: CapabilityCodeSchema.optional(),
    /** Filtre par mode d'exécution. */
    mode: z.enum(CAPABILITY_MODES).optional(),
    /** État transmis comme chaîne de query HTTP. */
    isEnabled: z.enum(['true', 'false']).optional(),
  })
  .strict();

/** Entrée de création validée avant l'appel au service. */
export type CreateCapabilityDto = z.infer<typeof CreateCapabilitySchema>;

/** Champs présents dans un patch validé. */
export type UpdateCapabilityDto = z.infer<typeof UpdateCapabilitySchema>;

/** Filtres de liste validés par `ListCapabilitiesQuerySchema`. */
export type ListCapabilitiesQuery = z.infer<typeof ListCapabilitiesQuerySchema>;

/**
 * Corps OpenAPI de création d'une capacité.
 *
 * Le code doit exister dans le catalogue seedé; une connexion compatible est
 * imposée par les vérifications applicatives et le trigger SQL.
 */
export class CreateCapabilityRequest {
  /** Code métier provenant du catalogue global de types de capacité. */
  @ApiProperty({
    type: String,
    description:
      'Code stable existant dans le catalogue `integration_capability_types`.',
    pattern: CAPABILITY_CODE_REGEX.source,
    example: 'payment.collect',
  })
  capabilityCode!: string;

  /** Mode du moteur; disabled par défaut évite toute activation implicite. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Mode de fonctionnement de la capacité; `live` exige une connexion production confirmée.',
    enum: CAPABILITY_MODES,
    default: 'disabled',
    example: 'sandbox',
  })
  mode?: CapabilityMode;

  /** État d'activation initial, désactivé par défaut. */
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Indique si le routeur peut sélectionner la capacité; false par défaut.',
    default: false,
    example: true,
  })
  isEnabled?: boolean;

  /** Délai maximal imposé à chaque exécution, entre 500 et 120000 ms. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Timeout maximal d’appel, exprimé en millisecondes.',
    minimum: 500,
    maximum: 120_000,
    default: 10_000,
    example: 15_000,
  })
  timeoutMs?: number;

  /** Nombre de nouvelles tentatives autorisé. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre maximal de reprises après un échec transitoire.',
    minimum: 0,
    maximum: 10,
    default: 3,
    example: 4,
  })
  maxRetries?: number;

  /** Seuil d'échecs consécutifs avant ouverture du breaker. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre d’échecs consécutifs avant ouverture du disjoncteur.',
    minimum: 1,
    maximum: 32_767,
    default: 5,
    example: 5,
  })
  breakerThreshold?: number;

  /** Délai de refroidissement du breaker avant une sonde. */
  @ApiPropertyOptional({
    type: Number,
    description:
      'Délai avant la prochaine sonde après ouverture du disjoncteur, en secondes.',
    minimum: 1,
    maximum: 2_147_483_647,
    default: 60,
    example: 120,
  })
  breakerCooldownSeconds?: number;
}

/**
 * DTO OpenAPI de patch partiel; tous les champs sont facultatifs mais le corps
 * doit en contenir au moins un.
 */
export class UpdateCapabilityRequest {
  /** Mode d'exécution désiré; les règles connexion/mode restent imposées. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Nouveau mode d’exploitation; `live` exige une connexion production confirmée.',
    enum: CAPABILITY_MODES,
    example: 'live',
  })
  mode?: CapabilityMode;

  /** Nouvel état d'activation de la capacité. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Active ou désactive la capacité.',
    example: true,
  })
  isEnabled?: boolean;

  /** Nouveau timeout, en millisecondes. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Timeout maximal d’appel, exprimé en millisecondes.',
    minimum: 500,
    maximum: 120_000,
    example: 15_000,
  })
  timeoutMs?: number;

  /** Nouvelle limite de reprises. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre maximal de reprises après un échec transitoire.',
    minimum: 0,
    maximum: 10,
    example: 4,
  })
  maxRetries?: number;

  /** Nouveau seuil d'ouverture du disjoncteur. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre d’échecs consécutifs avant ouverture du disjoncteur.',
    minimum: 1,
    maximum: 32_767,
    example: 5,
  })
  breakerThreshold?: number;

  /** Nouvelle durée de refroidissement, en secondes. */
  @ApiPropertyOptional({
    type: Number,
    description:
      'Délai avant la prochaine sonde après ouverture du disjoncteur, en secondes.',
    minimum: 1,
    maximum: 2_147_483_647,
    example: 120,
  })
  breakerCooldownSeconds?: number;
}

/** Projection publique d'une capacité et des détails non secrets de ses parents. */
export class CapabilityResponse {
  /** UUID primaire de la capacité. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID global de la capacité.',
    example: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  })
  id!: string;

  /** UUID du fournisseur parent, null si la connexion est globale. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant du fournisseur parent de la connexion, ou null.',
  })
  providerId!: string | null;

  /** Code du fournisseur parent, null si la connexion est globale. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code du fournisseur parent, ou null.',
    example: 'dgi_cm',
  })
  providerCode!: string | null;

  /** UUID de la connexion à laquelle cette capacité est rattachée. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la connexion parent.',
  })
  connectionId!: string;

  /** Code stable de la connexion parente. */
  @ApiProperty({
    type: String,
    description: 'Code de la connexion utilisée par le moteur.',
    example: 'dgi-cm-production',
  })
  connectionCode!: string;

  /** Environnement déclaré par la connexion parente. */
  @ApiProperty({
    type: String,
    enum: ['sandbox', 'production'],
    description: 'Environnement de la connexion parent.',
    example: 'production',
  })
  connectionEnvironment!: ConnectionEnvironment;

  /** État opérationnel de la connexion parent. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si la connexion parent est activée.',
    example: true,
  })
  connectionEnabled!: boolean;

  /** Vérification préalable de l'accès fournisseur. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si l’accès à l’API du fournisseur a été confirmé.',
    example: true,
  })
  accessConfirmed!: boolean;

  /** Code métier de capacité associé à ce provider. */
  @ApiProperty({
    type: String,
    description: 'Code du type de capacité référencé dans le catalogue global.',
    example: 'payment.collect',
  })
  capabilityCode!: string;

  /** Catégorie du type seedé associé. */
  @ApiProperty({
    type: String,
    description: 'Catégorie du type de capacité.',
    example: 'payment',
  })
  category!: string;

  /** Texte descriptif du type seedé associé. */
  @ApiProperty({
    type: String,
    description: 'Description catalogue du type de capacité.',
    example: 'Encaisser un paiement auprès d’un prestataire',
  })
  description!: string;

  /** Mode d'exécution configuré. */
  @ApiProperty({
    type: String,
    enum: CAPABILITY_MODES,
    description: 'Mode d’exploitation sélectionné.',
    example: 'live',
  })
  mode!: CapabilityMode;

  /** État d'activation de la capacité. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si le routeur peut utiliser cette capacité.',
    example: true,
  })
  isEnabled!: boolean;

  /** Timeout effectif en millisecondes. */
  @ApiProperty({
    type: Number,
    description: 'Délai maximal d’appel en millisecondes.',
    example: 10_000,
  })
  timeoutMs!: number;

  /** Nombre de reprises effectif. */
  @ApiProperty({
    type: Number,
    description: 'Nombre maximal de reprises configuré.',
    example: 3,
  })
  maxRetries!: number;

  /** Nombre d'échecs avant ouverture du breaker. */
  @ApiProperty({
    type: Number,
    description: 'Seuil d’échecs consécutifs du disjoncteur.',
    example: 5,
  })
  breakerThreshold!: number;

  /** Durée de refroidissement en secondes. */
  @ApiProperty({
    type: Number,
    description: 'Délai du disjoncteur avant une sonde, en secondes.',
    example: 60,
  })
  breakerCooldownSeconds!: number;

  /** Dernière vérification par un mécanisme système, ou null. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Date de la dernière vérification système; ce champ est en lecture seule.',
    example: '2026-10-12T10:15:00.000Z',
  })
  lastVerifiedAt!: string | null;
}

/** Page de capacités exposées par une liste globale ou imbriquée. */
export class ListCapabilitiesResponse {
  /** Capacités correspondant aux filtres de la page actuelle. */
  @ApiProperty({
    type: [CapabilityResponse],
    description: 'Capacités de la page courante.',
  })
  items!: CapabilityResponse[];

  /** Curseur opaque de continuation, ou null en fin de liste. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Curseur à transmettre pour lire la page suivante, ou null.',
  })
  nextCursor!: string | null;
}

/** Paramètres OpenAPI des filtres de listes de capacités. */
export class ListCapabilitiesQueryDto {
  /** Nombre maximal de lignes, borné à 200. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal de capacités à retourner.',
  })
  limit?: number;

  /** Curseur opaque retourné par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description: 'Curseur de pagination de la page précédente.',
  })
  cursor?: string;

  /** Filtre par UUID de connexion. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Restreint les résultats à une connexion.',
  })
  connectionId?: string;

  /** Filtre par UUID du fournisseur parent. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Restreint les résultats aux connexions d’un fournisseur.',
  })
  providerId?: string;

  /** Filtre exact par code de type. */
  @ApiPropertyOptional({
    type: String,
    pattern: CAPABILITY_CODE_REGEX.source,
    description: 'Code exact du type de capacité.',
    example: 'payment.collect',
  })
  capabilityCode?: string;

  /** Filtre exact par mode. */
  @ApiPropertyOptional({
    type: String,
    enum: CAPABILITY_MODES,
    description: 'Mode d’exécution configuré.',
  })
  mode?: CapabilityMode;

  /** Filtre textuel sur l'état d'activation. */
  @ApiPropertyOptional({
    type: String,
    enum: ['true', 'false'],
    description: 'Filtre les capacités actives ou désactivées.',
  })
  isEnabled?: 'true' | 'false';
}
