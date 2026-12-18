/**
 * Contrats Zod et OpenAPI de la ressource des routes d’intégration.
 *
 * Les contrats plateforme et organisation sont volontairement séparés :
 * l’administration plateforme ne gère que les portées `platform` et
 * `country`, tandis que les routes organisationnelles tirent leur
 * organisation du contexte authentifié, sans champ de propriété fourni par
 * le client.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

import { CONNECTION_COUNTRY_CODE_PATTERN } from '../connections/connections.dto';
import { CapabilityCodeSchema } from '../capability-types/capability-types.dto';

/** Portées enregistrées par les migrations 0023 et 0060. */
export const INTEGRATION_ROUTE_SCOPES = [
  'platform',
  'organization',
  'country',
] as const;

/** Types de repli autorisés par la contrainte de la table. */
export const INTEGRATION_ROUTE_FALLBACK_KINDS = ['manual', 'queue'] as const;

/** Champ partagé par les corps de création, hors propriété de portée. */
const routeFields = {
  /** Code catalogue de la capacité auquel cette étape s’applique. */
  capabilityCode: CapabilityCodeSchema,
  /** Rang d’essai dans la portée; la valeur la plus faible passe en premier. */
  priority: z.number().int().min(1).max(32_767),
  /** Capacité concrète, à fournir uniquement pour une étape sans repli. */
  capabilityId: z.uuid().nullable().optional(),
  /** Action de repli, à fournir uniquement si aucune capacité n’est choisie. */
  fallbackKind: z.enum(INTEGRATION_ROUTE_FALLBACK_KINDS).nullable().optional(),
  /** Activation de l’étape; la base applique `true` par défaut. */
  isEnabled: z.boolean().optional(),
} satisfies z.ZodRawShape;

/**
 * Vérifie que l’étape contient soit une capacité, soit un repli, mais jamais
 * les deux ni aucun des deux.
 *
 * @param route Champs d’étape validés par Zod.
 * @param context Contexte de raffinage Zod pour associer l’erreur au champ.
 */
function addStepInvariant(
  route: {
    capabilityId?: string | null;
    fallbackKind?: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;
  },
  context: z.RefinementCtx,
): void {
  const hasCapability = route.capabilityId != null;
  const hasFallback = route.fallbackKind != null;
  if (hasCapability === hasFallback) {
    context.addIssue({
      code: 'custom',
      path: ['capabilityId'],
      message: 'Une étape doit cibler une capacité ou définir un repli.',
    });
  }
}

/**
 * Valide la création d’une route globale ou associée à un pays.
 *
 * Une route de portée `country` doit sélectionner un code pays; une route
 * `platform` n’en accepte aucun. Les routes organisationnelles sont exclues.
 */
export const CreatePlatformIntegrationRouteSchema = z
  .object({
    ...routeFields,
    /** Portée administrée par la plateforme. */
    routeScope: z.enum(['platform', 'country']),
    /** Code pays requis pour la portée `country`, absent pour `platform`. */
    countryCode: z
      .string()
      .regex(CONNECTION_COUNTRY_CODE_PATTERN, 'Code pays ISO invalide.')
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((route, context) => {
    addStepInvariant(route, context);
    if (route.routeScope === 'country' && !route.countryCode) {
      context.addIssue({
        code: 'custom',
        path: ['countryCode'],
        message: 'Une route de portée pays doit préciser un code pays.',
      });
    }
    if (route.routeScope === 'platform' && route.countryCode != null) {
      context.addIssue({
        code: 'custom',
        path: ['countryCode'],
        message: 'Une route globale ne peut pas préciser de code pays.',
      });
    }
  });

/**
 * Valide la création d’une route liée à l’organisation active.
 *
 * La portée et l’identifiant d’organisation sont assignés côté serveur. Les
 * champs inconnus sont refusés, notamment `organizationId` et `routeScope`.
 */
export const CreateOrganizationIntegrationRouteSchema = z
  .object(routeFields)
  .strict()
  .superRefine(addStepInvariant);

/**
 * Valide un patch non vide d’une route plateforme ou pays.
 *
 * La portée reste immuable; le service fusionne le patch avec la route
 * courante pour garantir la cohérence du code pays avant l’écriture.
 */
export const UpdatePlatformIntegrationRouteSchema = z
  .object({
    /** Nouveau code catalogue de capacité. */
    capabilityCode: routeFields.capabilityCode.optional(),
    /** Nouveau rang d’essai dans la portée existante. */
    priority: routeFields.priority.optional(),
    /** Nouvelle capacité, ou null en cas de passage à un repli. */
    capabilityId: routeFields.capabilityId,
    /** Nouveau repli, ou null en cas de sélection d’une capacité. */
    fallbackKind: routeFields.fallbackKind,
    /** Code pays à remplacer ou effacer, selon la portée existante. */
    countryCode: z
      .string()
      .regex(CONNECTION_COUNTRY_CODE_PATTERN, 'Code pays ISO invalide.')
      .nullable()
      .optional(),
    /** Active ou désactive la route. */
    isEnabled: routeFields.isEnabled,
  })
  .strict()
  .refine((route) => Object.keys(route).length > 0, {
    message: 'Le patch doit contenir au moins un champ.',
  });

/**
 * Valide un patch non vide d’une route organisationnelle.
 *
 * Les champs de portée, de pays et de propriété sont refusés par le schéma
 * strict et ne peuvent pas être modifiés par le client.
 */
export const UpdateOrganizationIntegrationRouteSchema = z
  .object({
    /** Nouveau code catalogue de capacité. */
    capabilityCode: routeFields.capabilityCode.optional(),
    /** Nouveau rang d’essai dans la portée de l’organisation active. */
    priority: routeFields.priority.optional(),
    /** Nouvelle capacité, ou null en cas de passage à un repli. */
    capabilityId: routeFields.capabilityId,
    /** Nouveau repli, ou null en cas de sélection d’une capacité. */
    fallbackKind: routeFields.fallbackKind,
    /** Active ou désactive la route. */
    isEnabled: routeFields.isEnabled,
  })
  .strict()
  .refine((route) => Object.keys(route).length > 0, {
    message: 'Le patch doit contenir au moins un champ.',
  });

/** Paramètres de pagination et de filtre communs aux listes de routes. */
const commonListShape = {
  /** Taille de page, limitée à 200 lignes. */
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Curseur UUID opaque transmis par la page précédente. */
  cursor: z.string().min(1).max(2_000).optional(),
  /** Filtre exact par code de capacité. */
  capabilityCode: CapabilityCodeSchema.optional(),
  /** Filtre d’activation encodé en chaîne dans la query HTTP. */
  isEnabled: z.enum(['true', 'false']).optional(),
};

/** Valide les filtres plateforme sans ouvrir l’accès aux routes tenant. */
export const ListPlatformIntegrationRoutesQuerySchema = z
  .object({
    ...commonListShape,
    /** Filtre exact par portée plateforme ou pays. */
    routeScope: z.enum(['platform', 'country']).optional(),
    /** Filtre pays; utilisable uniquement pour les routes de portée pays. */
    countryCode: z
      .string()
      .regex(CONNECTION_COUNTRY_CODE_PATTERN, 'Code pays ISO invalide.')
      .optional(),
  })
  .strict();

/** Valide les filtres organisation sans accepter de sélecteur de tenant. */
export const ListOrganizationIntegrationRoutesQuerySchema = z
  .object(commonListShape)
  .strict();

/** Corps validé pour créer une route globale ou de portée pays. */
export type CreatePlatformIntegrationRouteDto = z.infer<
  typeof CreatePlatformIntegrationRouteSchema
>;

/** Corps validé pour créer une route de l’organisation active. */
export type CreateOrganizationIntegrationRouteDto = z.infer<
  typeof CreateOrganizationIntegrationRouteSchema
>;

/** Champs modifiables d’une route plateforme ou pays. */
export type UpdatePlatformIntegrationRouteDto = z.infer<
  typeof UpdatePlatformIntegrationRouteSchema
>;

/** Champs modifiables d’une route de l’organisation active. */
export type UpdateOrganizationIntegrationRouteDto = z.infer<
  typeof UpdateOrganizationIntegrationRouteSchema
>;

/** Filtres plateforme validés et paramètres de pagination. */
export type ListPlatformIntegrationRoutesQuery = z.infer<
  typeof ListPlatformIntegrationRoutesQuerySchema
>;

/** Filtres organisation validés et paramètres de pagination. */
export type ListOrganizationIntegrationRoutesQuery = z.infer<
  typeof ListOrganizationIntegrationRoutesQuerySchema
>;

/** Contrat OpenAPI du corps de création plateforme/pays. */
export class CreatePlatformIntegrationRouteRequest {
  /** Code catalogue de capacité auquel la route s’applique. */
  @ApiProperty({
    type: String,
    description: 'Code existant du catalogue des types de capacité.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode!: string;

  /** Rang de résolution; les nombres les plus faibles sont essayés d’abord. */
  @ApiProperty({
    type: Number,
    description: 'Priorité de cette étape dans sa portée.',
    minimum: 1,
    maximum: 32_767,
    example: 10,
  })
  priority!: number;

  /** UUID de capacité; nul ou absent uniquement pour une étape de repli. */
  @ApiPropertyOptional({
    type: String,
    description:
      'UUID d’une capacité existante; à omettre ou mettre à null pour une étape de repli.',
    format: 'uuid',
    nullable: true,
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId?: string | null;

  /** Repli manuel ou en file, exclusif à une étape sans capacité. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Mode de repli; à omettre ou mettre à null lorsqu’une capacité est sélectionnée.',
    enum: INTEGRATION_ROUTE_FALLBACK_KINDS,
    nullable: true,
    example: 'queue',
  })
  fallbackKind?: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;

  /** Portée globale ou pays, choisie à la création et immuable ensuite. */
  @ApiProperty({
    type: String,
    description:
      'Portée de la route; `country` exige un code pays et `platform` l’interdit.',
    enum: ['platform', 'country'],
    example: 'country',
  })
  routeScope!: 'platform' | 'country';

  /** Code ISO 3166-1 alpha-2 obligatoire pour les routes pays. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Code pays ISO 3166-1 alpha-2; obligatoire si la portée vaut `country`.',
    pattern: '^[A-Z]{2}$',
    minLength: 2,
    maxLength: 2,
    nullable: true,
    example: 'CM',
  })
  countryCode?: string | null;

  /** État actif initial; la base applique `true` par défaut. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Indique si le moteur peut sélectionner cette route.',
    default: true,
    example: true,
  })
  isEnabled?: boolean;
}

/** Contrat OpenAPI du corps de création organisationnelle. */
export class CreateOrganizationIntegrationRouteRequest {
  /** Code catalogue de capacité auquel la route s’applique. */
  @ApiProperty({
    type: String,
    description: 'Code existant du catalogue des types de capacité.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode!: string;

  /** Rang de résolution; les nombres les plus faibles sont essayés d’abord. */
  @ApiProperty({
    type: Number,
    description: 'Priorité de cette étape dans la portée de l’organisation.',
    minimum: 1,
    maximum: 32_767,
    example: 10,
  })
  priority!: number;

  /** UUID de capacité; nul ou absent uniquement pour une étape de repli. */
  @ApiPropertyOptional({
    type: String,
    description:
      'UUID d’une capacité existante; à omettre ou mettre à null pour une étape de repli.',
    format: 'uuid',
    nullable: true,
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId?: string | null;

  /** Repli manuel ou en file, exclusif à une étape sans capacité. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Mode de repli; à omettre ou mettre à null lorsqu’une capacité est sélectionnée.',
    enum: INTEGRATION_ROUTE_FALLBACK_KINDS,
    nullable: true,
    example: 'queue',
  })
  fallbackKind?: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;

  /** État actif initial; la base applique `true` par défaut. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Indique si le moteur peut sélectionner cette route.',
    default: true,
    example: true,
  })
  isEnabled?: boolean;
}

/** Contrat OpenAPI du patch plateforme/pays. */
export class UpdatePlatformIntegrationRouteRequest {
  /** Nouveau code catalogue de capacité. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code existant du catalogue des types de capacité.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode?: string;

  /** Nouveau rang de résolution dans la portée existante. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nouvelle priorité, comprise entre 1 et 32 767.',
    minimum: 1,
    maximum: 32_767,
    example: 20,
  })
  priority?: number;

  /** Nouvelle capacité, ou nul pour configurer un repli. */
  @ApiPropertyOptional({
    type: String,
    description: 'UUID de la capacité de remplacement, ou null.',
    format: 'uuid',
    nullable: true,
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId?: string | null;

  /** Nouveau repli, ou nul pour utiliser une capacité concrète. */
  @ApiPropertyOptional({
    type: String,
    description: 'Type de repli de remplacement, ou null.',
    enum: INTEGRATION_ROUTE_FALLBACK_KINDS,
    nullable: true,
    example: 'manual',
  })
  fallbackKind?: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;

  /** Code pays cohérent avec la portée immuable de la route. */
  @ApiPropertyOptional({
    type: String,
    description:
      'Code ISO du pays; requis pour une portée pays et interdit pour une portée globale.',
    pattern: '^[A-Z]{2}$',
    minLength: 2,
    maxLength: 2,
    nullable: true,
    example: 'CM',
  })
  countryCode?: string | null;

  /** Active ou désactive la route. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Nouvel état d’activation de la route.',
    example: false,
  })
  isEnabled?: boolean;
}

/** Contrat OpenAPI du patch d’une route organisationnelle. */
export class UpdateOrganizationIntegrationRouteRequest {
  /** Nouveau code catalogue de capacité. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code existant du catalogue des types de capacité.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode?: string;

  /** Nouveau rang de résolution dans la portée de l’organisation active. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nouvelle priorité, comprise entre 1 et 32 767.',
    minimum: 1,
    maximum: 32_767,
    example: 20,
  })
  priority?: number;

  /** Nouvelle capacité, ou nul pour configurer un repli. */
  @ApiPropertyOptional({
    type: String,
    description: 'UUID de la capacité de remplacement, ou null.',
    format: 'uuid',
    nullable: true,
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId?: string | null;

  /** Nouveau repli, ou nul pour utiliser une capacité concrète. */
  @ApiPropertyOptional({
    type: String,
    description: 'Type de repli de remplacement, ou null.',
    enum: INTEGRATION_ROUTE_FALLBACK_KINDS,
    nullable: true,
    example: 'manual',
  })
  fallbackKind?: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;

  /** Active ou désactive la route. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Nouvel état d’activation de la route.',
    example: false,
  })
  isEnabled?: boolean;
}

/** Projection publique d’une route de plateforme ou d’organisation. */
export class IntegrationRouteResponse {
  /** Identifiant UUID de la route. */
  @ApiProperty({
    type: String,
    description: 'Identifiant unique de la route.',
    format: 'uuid',
    example: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  })
  id!: string;

  /** Code catalogue de la capacité acheminée. */
  @ApiProperty({
    type: String,
    description: 'Code catalogue de capacité associé à cette route.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode!: string;

  /** Portée persistée; aucune donnée de propriété organisationnelle n’est exposée. */
  @ApiProperty({
    type: String,
    description: 'Portée de routage enregistrée pour cette route.',
    enum: INTEGRATION_ROUTE_SCOPES,
    example: 'country',
  })
  routeScope!: (typeof INTEGRATION_ROUTE_SCOPES)[number];

  /** Code pays des routes pays, sinon null. */
  @ApiProperty({
    type: String,
    description: 'Code pays de la portée, ou null pour les autres portées.',
    pattern: '^[A-Z]{2}$',
    nullable: true,
    example: 'CM',
  })
  countryCode!: string | null;

  /** Rang d’exécution dans la portée de la route. */
  @ApiProperty({
    type: Number,
    description:
      'Ordre de résolution; les valeurs inférieures sont prioritaires.',
    example: 10,
  })
  priority!: number;

  /** UUID de capacité concrète, ou null pour une étape de repli. */
  @ApiProperty({
    type: String,
    description: 'UUID de la capacité sélectionnée, ou null pour un repli.',
    format: 'uuid',
    nullable: true,
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  capabilityId!: string | null;

  /** Type de repli, ou null quand une capacité concrète est choisie. */
  @ApiProperty({
    type: String,
    description: 'Type de repli configuré, ou null pour une capacité concrète.',
    enum: INTEGRATION_ROUTE_FALLBACK_KINDS,
    nullable: true,
    example: 'queue',
  })
  fallbackKind!: (typeof INTEGRATION_ROUTE_FALLBACK_KINDS)[number] | null;

  /** Indique si le moteur peut considérer cette route. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si la route est activée.',
    example: true,
  })
  isEnabled!: boolean;
}

/** Paramètres OpenAPI de la liste des routes plateforme. */
export class ListPlatformIntegrationRoutesQueryDto {
  /** Nombre maximal de routes demandées pour cette page. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre maximal de routes à retourner, de 1 à 200.',
    minimum: 1,
    maximum: 200,
    default: 50,
    example: 50,
  })
  limit?: number;

  /** Curseur opaque de la page précédente. */
  @ApiPropertyOptional({
    type: String,
    description: 'Curseur UUID opaque retourné par la page précédente.',
    maxLength: 2_000,
    example: 'eyJpZCI6Ijg2ZjRhMTZkLWY3ZGYtNDhlZi1hM2ExLWE2MjkwM2ViZGEyMSJ9',
  })
  cursor?: string;

  /** Filtre exact par code de capacité. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code catalogue exact de la capacité recherchée.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode?: string;

  /** Filtre de portée réservé aux routes administrées par la plateforme. */
  @ApiPropertyOptional({
    type: String,
    description: 'Restreint les résultats aux routes globales ou pays.',
    enum: ['platform', 'country'],
    example: 'country',
  })
  routeScope?: 'platform' | 'country';

  /** Filtre pays pour les routes dont la portée vaut `country`. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code ISO 3166-1 alpha-2 du pays.',
    pattern: '^[A-Z]{2}$',
    minLength: 2,
    maxLength: 2,
    example: 'CM',
  })
  countryCode?: string;

  /** Filtre d’activation transmis sous forme de chaîne HTTP. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre d’état : true pour actives, false pour désactivées.',
    enum: ['true', 'false'],
    example: 'true',
  })
  isEnabled?: 'true' | 'false';
}

/** Paramètres OpenAPI de la liste de l’organisation active. */
export class ListOrganizationIntegrationRoutesQueryDto {
  /** Nombre maximal de routes demandées pour cette page. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre maximal de routes à retourner, de 1 à 200.',
    minimum: 1,
    maximum: 200,
    default: 50,
    example: 50,
  })
  limit?: number;

  /** Curseur opaque de la page précédente. */
  @ApiPropertyOptional({
    type: String,
    description: 'Curseur UUID opaque retourné par la page précédente.',
    maxLength: 2_000,
    example: 'eyJpZCI6Ijg2ZjRhMTZkLWY3ZGYtNDhlZi1hM2ExLWE2MjkwM2ViZGEyMSJ9',
  })
  cursor?: string;

  /** Filtre exact par code de capacité. */
  @ApiPropertyOptional({
    type: String,
    description: 'Code catalogue exact de la capacité recherchée.',
    pattern: '^[a-z]+(\\.[a-z_]+)+$',
    example: 'tax.declaration.submit',
  })
  capabilityCode?: string;

  /** Filtre d’activation transmis sous forme de chaîne HTTP. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre d’état : true pour actives, false pour désactivées.',
    enum: ['true', 'false'],
    example: 'true',
  })
  isEnabled?: 'true' | 'false';
}

/** Enveloppe OpenAPI paginée renvoyée par les deux index de routes. */
export class ListIntegrationRoutesResponse {
  /** Routes de la page courante, triées par UUID décroissant. */
  @ApiProperty({
    type: [IntegrationRouteResponse],
    description: 'Routes correspondant aux filtres de la page courante.',
  })
  items!: IntegrationRouteResponse[];

  /** Curseur de continuation opaque, ou null quand la liste est terminée. */
  @ApiProperty({
    type: String,
    description: 'Curseur à transmettre pour la page suivante, ou null.',
    nullable: true,
    example: null,
  })
  nextCursor!: string | null;
}
