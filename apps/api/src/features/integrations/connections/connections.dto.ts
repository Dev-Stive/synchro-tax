/**
 * Contrats runtime et OpenAPI de l'administration plateforme des connexions.
 *
 * Les schémas Zod valident les requêtes à l'exécution; les DTO de classe
 * décrivent les mêmes formes dans OpenAPI. Les valeurs de secret sont
 * acceptées uniquement en écriture et ne figurent jamais dans un DTO réponse.
 * La référence Vault reste un détail interne du dépôt et du service.
 */
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { z } from 'zod';

import {
  INTEGRATION_KINDS,
  type IntegrationKind,
} from '../providers/providers.dto';

/** Source commune des valeurs de l'enum PostgreSQL `integration_kind`. */
export const CONNECTION_KINDS = INTEGRATION_KINDS;

/** Valeurs autorisées par l'enum PostgreSQL `integration_environment`. */
export const CONNECTION_ENVIRONMENTS = ['sandbox', 'production'] as const;

/** Motif commun au code stable stocké dans `integration_connections.code`. */
export const CONNECTION_CODE_PATTERN = /^[a-z0-9_-]+$/;

/** Motif ISO 3166-1 alpha-2 des codes pays référencés par une connexion. */
export const CONNECTION_COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/;

/** Type métier d'une connexion, partagé avec le catalogue des fournisseurs. */
export type ConnectionKind = IntegrationKind;

/** Environnement dans lequel le fournisseur exécute ses appels. */
export type ConnectionEnvironment = (typeof CONNECTION_ENVIRONMENTS)[number];

/** Valide une URL absolue HTTPS sans identifiants incorporés. */
const httpsUrlSchema = z.url().refine(
  (value) => {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  },
  { message: 'URL must use HTTPS and must not contain credentials' },
);

/** Valide une valeur de secret à stocker; le secret vide n'a aucun sens. */
const secretSchema = z.string().min(1).max(10_000);

/**
 * Champs de connexion partagés par les schémas de création et de patch.
 *
 * Les valeurs par défaut de création sont ajoutées séparément afin qu'un
 * patch ne transforme pas l'omission d'un champ en remise à zéro implicite.
 */
const mutableConnectionFields = {
  /** Code global unique utilisé dans le routage et les journaux. */
  code: z.string().trim().min(1).max(100).regex(CONNECTION_CODE_PATTERN),
  /** Famille fonctionnelle de la connexion. */
  kind: z.enum(CONNECTION_KINDS),
  /** Environnement de destination de la connexion. */
  environment: z.enum(CONNECTION_ENVIRONMENTS),
  /** Libellé de la connexion affiché par les outils d'administration. */
  label: z.string().trim().min(1).max(255),
  /** Active ou désactive la connexion pour le moteur de routage. */
  isEnabled: z.boolean(),
  /** Priorité principale parmi les connexions actives du fournisseur. */
  isPrimary: z.boolean(),
  /** URL HTTPS de base utilisée par l'adaptateur, ou null pour l'effacer. */
  baseUrl: httpsUrlSchema.nullable().optional(),
  /** Nouveau secret en clair, stocké immédiatement dans Vault. */
  secret: secretSchema.optional(),
  /** Confirme qu'un accès réel au service a été vérifié. */
  accessConfirmed: z.boolean(),
  /** Référence non secrète vers une preuve de validation, ou null. */
  evidenceReference: z.string().trim().min(1).max(2_000).nullable().optional(),
  /** Pays auquel cette connexion s'applique, ou null si elle est globale. */
  countryCode: z
    .string()
    .regex(CONNECTION_COUNTRY_CODE_PATTERN)
    .nullable()
    .optional(),
  /** Échéance facultative du secret, horodatée en ISO 8601. */
  secretExpiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
  /** Ordre d'affichage stable dans les listes d'administration. */
  sortOrder: z.number().int().min(-32_768).max(32_767),
} satisfies z.ZodRawShape;

/**
 * Vérifie la contrainte SQL `integration_connections_production_needs_proof`
 * sur l'état final d'une connexion activée en production.
 *
 * @param connection Champs dont l'activation et les preuves sont connues.
 * @param context Contexte Zod recevant les diagnostics de validation.
 */
function validateProductionProof(
  connection: {
    environment?: ConnectionEnvironment;
    isEnabled?: boolean;
    accessConfirmed?: boolean;
    evidenceReference?: string | null;
  },
  context: z.RefinementCtx,
): void {
  if (connection.environment !== 'production' || !connection.isEnabled) return;

  if (!connection.accessConfirmed) {
    context.addIssue({
      code: 'custom',
      path: ['accessConfirmed'],
      message: 'Enabled production connections require confirmed access',
    });
  }
  if (!connection.evidenceReference?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['evidenceReference'],
      message: 'Enabled production connections require evidence',
    });
  }
}

/**
 * Valide la création d'une connexion rattachée au fournisseur du chemin.
 *
 * Le secret est facultatif : lorsqu'il est présent, il est placé dans Vault
 * avant toute référence SQL. Les champs gérés par la base, dont l'identifiant
 * et les horodatages, ne sont pas acceptés.
 */
export const CreateConnectionSchema = z
  .object({
    code: mutableConnectionFields.code,
    kind: mutableConnectionFields.kind,
    environment: mutableConnectionFields.environment,
    label: mutableConnectionFields.label,
    isEnabled: mutableConnectionFields.isEnabled.default(false),
    isPrimary: mutableConnectionFields.isPrimary.default(false),
    baseUrl: mutableConnectionFields.baseUrl,
    secret: mutableConnectionFields.secret,
    accessConfirmed: mutableConnectionFields.accessConfirmed.default(false),
    evidenceReference: mutableConnectionFields.evidenceReference,
    countryCode: mutableConnectionFields.countryCode,
    secretExpiresAt: mutableConnectionFields.secretExpiresAt,
    sortOrder: mutableConnectionFields.sortOrder.default(0),
  })
  .strict()
  .superRefine(validateProductionProof);

/**
 * Valide un patch non vide d'une connexion existante.
 *
 * Un secret fourni remplace le secret actuel; l'omission le conserve. La
 * suppression directe d'un secret n'est pas acceptée par ce patch afin de
 * préserver son cycle de vie Vault séparément de la modification générale.
 */
export const UpdateConnectionSchema = z
  .object(mutableConnectionFields)
  .omit({ secret: true })
  .extend({ secret: secretSchema.optional() })
  .partial()
  .strict()
  .refine((connection) => Object.keys(connection).length > 0, {
    message: 'At least one connection field must be supplied',
  });

/**
 * Valide les paramètres communs aux listes globale et imbriquée.
 *
 * Les booléens de filtre sont des chaînes parce que les paramètres HTTP sont
 * textuels; `limit` est coercé en entier puis borné avant la requête SQL.
 */
export const ListConnectionsQuerySchema = z
  .object({
    /** Taille de page demandée, limitée pour maîtriser le coût SQL. */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Curseur opaque de la dernière page, s'il y en a une. */
    cursor: z.string().min(1).max(2_000).optional(),
    /** Recherche partielle par code ou libellé. */
    q: z.string().trim().min(1).max(120).optional(),
    /** Filtre exact par fournisseur dans la liste transversale. */
    providerId: z.uuid().optional(),
    /** Filtre par domaine fonctionnel. */
    kind: z.enum(CONNECTION_KINDS).optional(),
    /** Filtre par environnement sandbox ou production. */
    environment: z.enum(CONNECTION_ENVIRONMENTS).optional(),
    /** Filtre d'activation transmis comme `true` ou `false`. */
    isEnabled: z.enum(['true', 'false']).optional(),
    /** Filtre exact par pays ISO alpha-2. */
    countryCode: z.string().regex(CONNECTION_COUNTRY_CODE_PATTERN).optional(),
  })
  .strict();

/** Forme de création validée avant l'appel au service. */
export type CreateConnectionDto = z.infer<typeof CreateConnectionSchema>;

/** Champs effectivement fournis dans un patch validé. */
export type UpdateConnectionDto = z.infer<typeof UpdateConnectionSchema>;

/** Filtres de liste validés par `ListConnectionsQuerySchema`. */
export type ListConnectionsQuery = z.infer<typeof ListConnectionsQuerySchema>;

/**
 * Corps OpenAPI de création d'une connexion.
 *
 * Les métadonnées Swagger sont explicites pour chaque propriété; Zod reste
 * l'autorité de validation à l'exécution.
 */
export class CreateConnectionRequest {
  /** Code stable unique utilisé par les adaptateurs et les journaux. */
  @ApiProperty({
    type: String,
    description:
      'Code unique de la connexion, composé de minuscules, chiffres, tirets ou underscores.',
    minLength: 1,
    maxLength: 100,
    pattern: CONNECTION_CODE_PATTERN.source,
    example: 'dgi-cm-production',
  })
  code!: string;

  /** Famille fonctionnelle stockée dans l'enum PostgreSQL. */
  @ApiProperty({
    type: String,
    description: 'Domaine d’intégration de la connexion.',
    enum: CONNECTION_KINDS,
    example: 'tax_administration',
  })
  kind!: ConnectionKind;

  /** Environnement auquel l'adaptateur enverra ses requêtes. */
  @ApiProperty({
    type: String,
    description: 'Environnement cible de la connexion.',
    enum: CONNECTION_ENVIRONMENTS,
    example: 'production',
  })
  environment!: ConnectionEnvironment;

  /** Libellé opérationnel visible par les administrateurs. */
  @ApiProperty({
    type: String,
    description: 'Nom court affiché pour identifier cette configuration.',
    minLength: 1,
    maxLength: 255,
    example: 'DGI Cameroon production',
  })
  label!: string;

  /** Désactivée par défaut pour éviter toute activation accidentelle. */
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Indique si le moteur peut sélectionner cette connexion; false par défaut.',
    default: false,
    example: true,
  })
  isEnabled?: boolean;

  /** Désactivée par défaut pour éviter de remplacer une priorité existante. */
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Marque la connexion comme principale parmi les connexions actives de cet environnement.',
    default: false,
    example: false,
  })
  isPrimary?: boolean;

  /** Adresse de base HTTPS; peut être omise ou explicitement nulle. */
  @ApiPropertyOptional({
    type: String,
    description:
      'URL HTTPS de base utilisée par l’adaptateur; les identifiants intégrés sont interdits.',
    format: 'uri',
    pattern: '^https://',
    nullable: true,
    example: 'https://api.example.test/v1',
  })
  baseUrl?: string | null;

  /** Secret en clair accepté uniquement en écriture et stocké dans Vault. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Credential en clair à stocker dans Vault; jamais renvoyé par l’API ni inclus dans les journaux.',
    minLength: 1,
    maxLength: 10_000,
    writeOnly: true,
    example: '••••••••••••',
  })
  secret?: string;

  /** Confirmation humaine de la validité des accès fournisseur. */
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Confirme qu’un test d’accès a été réalisé; requis pour activer une connexion production.',
    default: false,
    example: true,
  })
  accessConfirmed?: boolean;

  /** Référence de preuve non secrète, requise en production activée. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Référence non secrète vers la preuve d’accès; requise pour une connexion production activée.',
    minLength: 1,
    maxLength: 2_000,
    nullable: true,
    example: 'ticket-ops-2026-041',
  })
  evidenceReference?: string | null;

  /** Code pays auquel s'applique cette connexion, ou null pour aucune restriction. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Code pays ISO 3166-1 alpha-2; null signifie qu’aucun pays n’est associé.',
    pattern: CONNECTION_COUNTRY_CODE_PATTERN.source,
    nullable: true,
    example: 'CM',
  })
  countryCode?: string | null;

  /** Date d'expiration facultative du secret; la rotation est gérée côté serveur. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Échéance du secret en date-heure ISO 8601 avec fuseau; null pour supprimer l’échéance.',
    format: 'date-time',
    nullable: true,
    example: '2027-01-15T12:00:00.000Z',
  })
  secretExpiresAt?: string | null;

  /** Ordre de tri dans les écrans d'administration. */
  @ApiPropertyOptional({
    type: Number,
    description:
      'Ordre numérique de présentation; les valeurs les plus petites apparaissent en premier.',
    minimum: -32_768,
    maximum: 32_767,
    default: 0,
    example: 10,
  })
  sortOrder?: number;
}

/**
 * Corps OpenAPI du patch d'une connexion.
 *
 * Tous les champs sont facultatifs; au moins un champ doit être transmis.
 * L'omission du secret le conserve et une nouvelle valeur le fait tourner.
 */
export class UpdateConnectionRequest extends PartialType(
  CreateConnectionRequest,
) {}

/** Projection de réponse publique, sans secret ni référence Vault. */
export class ConnectionResponse {
  /** Identifiant primaire de la connexion. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID global de la connexion.',
    example: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  })
  id!: string;

  /** Fournisseur parent, null si la connexion n'est rattachée à aucun fournisseur. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'UUID du fournisseur parent, ou null.',
    example: 'ad0c5d42-ecaf-4f16-95f8-7708ee6f0175',
  })
  providerId!: string | null;

  /** Code stable global de la connexion. */
  @ApiProperty({
    type: String,
    description: 'Code stable utilisé par les adaptateurs.',
    example: 'dgi-cm-production',
  })
  code!: string;

  /** Famille fonctionnelle de la connexion. */
  @ApiProperty({
    type: String,
    enum: CONNECTION_KINDS,
    description: 'Domaine d’intégration de la connexion.',
    example: 'tax_administration',
  })
  kind!: ConnectionKind;

  /** Environnement configuré. */
  @ApiProperty({
    type: String,
    enum: CONNECTION_ENVIRONMENTS,
    description: 'Environnement cible de la connexion.',
    example: 'production',
  })
  environment!: ConnectionEnvironment;

  /** Libellé visible de la connexion. */
  @ApiProperty({
    type: String,
    description: 'Nom lisible de la configuration.',
    example: 'DGI Cameroon production',
  })
  label!: string;

  /** État d'activation du routage vers cette connexion. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si le moteur de routage peut utiliser la connexion.',
    example: true,
  })
  isEnabled!: boolean;

  /** État de priorité parmi les connexions du fournisseur et de l'environnement. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si la connexion active est marquée comme principale.',
    example: false,
  })
  isPrimary!: boolean;

  /** URL de base HTTPS, ou null. */
  @ApiProperty({
    type: String,
    format: 'uri',
    nullable: true,
    description: 'URL HTTPS de base configurée, ou null.',
    example: 'https://api.example.test/v1',
  })
  baseUrl!: string | null;

  /** Indicateur non sensible de présence d'une référence Vault. */
  @ApiProperty({
    type: Boolean,
    description:
      'Indique seulement si un secret est configuré; aucune valeur ni référence Vault n’est renvoyée.',
    example: true,
  })
  hasSecret!: boolean;

  /** Résultat de la vérification d'accès au fournisseur. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si l’accès à l’API a été confirmé.',
    example: true,
  })
  accessConfirmed!: boolean;

  /** Référence de preuve non secrète, ou null. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Référence documentaire non secrète, ou null.',
    example: 'ticket-ops-2026-041',
  })
  evidenceReference!: string | null;

  /** Pays associé à la connexion, ou null. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code pays ISO alpha-2, ou null.',
    example: 'CM',
  })
  countryCode!: string | null;

  /** Dernière rotation de credential effectuée côté serveur, ou null. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Horodatage ISO de la dernière rotation du secret; null si aucun secret n’a été enregistré.',
    example: '2026-09-10T08:30:00.000Z',
  })
  secretRotatedAt!: string | null;

  /** Expiration programmée du credential, ou null. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date d’expiration ISO du secret, ou null.',
    example: '2027-01-15T12:00:00.000Z',
  })
  secretExpiresAt!: string | null;

  /** Ordre de présentation des connexions. */
  @ApiProperty({
    type: Number,
    description: 'Valeur de tri persistée.',
    example: 10,
  })
  sortOrder!: number;

  /** Création au format ISO UTC. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Horodatage UTC de création.',
    example: '2026-09-10T08:30:00.000Z',
  })
  createdAt!: string;

  /** Dernière modification au format ISO UTC. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Horodatage UTC de la dernière modification.',
    example: '2026-09-10T08:30:00.000Z',
  })
  updatedAt!: string;
}

/** Réponse paginée de la liste des connexions. */
export class ListConnectionsResponse {
  /** Connexions correspondant à la page et aux filtres courants. */
  @ApiProperty({
    type: [ConnectionResponse],
    description: 'Connexions de la page courante.',
  })
  items!: ConnectionResponse[];

  /** Curseur opaque de continuation, ou null si la page est terminale. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Curseur à transmettre au paramètre `cursor` pour lire la page suivante, ou null.',
    example: null,
  })
  nextCursor!: string | null;
}

/** Documentation OpenAPI des filtres de liste transmis en query string. */
export class ListConnectionsQueryDto {
  /** Taille de page, entre 1 et 200, avec une valeur par défaut de 50. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal de connexions à retourner.',
    example: 50,
  })
  limit?: number;

  /** Curseur opaque renvoyé par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description: 'Curseur de pagination retourné par la page précédente.',
  })
  cursor?: string;

  /** Recherche textuelle partielle par code ou libellé. */
  @ApiPropertyOptional({
    type: String,
    minLength: 1,
    maxLength: 120,
    description: 'Recherche insensible à la casse dans le code et le libellé.',
    example: 'dgi',
  })
  q?: string;

  /** Filtre transverse par UUID du fournisseur. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Restreint les résultats à un fournisseur.',
  })
  providerId?: string;

  /** Filtre exact par famille fonctionnelle. */
  @ApiPropertyOptional({
    type: String,
    enum: CONNECTION_KINDS,
    description: 'Restreint les résultats à une famille d’intégration.',
  })
  kind?: ConnectionKind;

  /** Filtre exact par environnement. */
  @ApiPropertyOptional({
    type: String,
    enum: CONNECTION_ENVIRONMENTS,
    description: 'Restreint les résultats à un environnement.',
  })
  environment?: ConnectionEnvironment;

  /** Filtre textuel sur l'état d'activation. */
  @ApiPropertyOptional({
    type: String,
    enum: ['true', 'false'],
    description: 'Filtre les connexions activées ou désactivées.',
  })
  isEnabled?: 'true' | 'false';

  /** Filtre par code pays ISO alpha-2. */
  @ApiPropertyOptional({
    type: String,
    pattern: CONNECTION_COUNTRY_CODE_PATTERN.source,
    description: 'Code pays ISO 3166-1 alpha-2.',
    example: 'CM',
  })
  countryCode?: string;
}
