/**
 * Contrats Zod et OpenAPI du journal immuable des échanges d’intégration.
 *
 * L’API ne crée, ne modifie ni ne supprime ces enregistrements : le moteur
 * d’intégration les écrit au fil des appels distants. Les métadonnées de
 * requête/réponse et les raisons de repli ne sont jamais exposées, car elles
 * peuvent contenir des secrets ou des données métier sensibles.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

import { CapabilityCodeSchema } from '../capability-types/capability-types.dto';

/** Valeurs enregistrées par l’énumération PostgreSQL `exchange_direction`. */
export const EXCHANGE_DIRECTIONS = ['outbound', 'inbound'] as const;

/** Valide un horodatage ISO avec fuseau pour les bornes de recherche. */
const exchangeDateSchema = z.iso.datetime({ offset: true });

/** Filtres partagés par l’index transversal et l’index d’une connexion. */
const commonExchangeFilters = {
  /** Nombre maximal de lignes retournées; la valeur par défaut est 50. */
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Curseur opaque de la page précédente, limité en taille. */
  cursor: z.string().min(1).max(2_000).optional(),
  /** Filtre exact par sens de l’échange. */
  direction: z.enum(EXCHANGE_DIRECTIONS).optional(),
  /** Filtre exact par opération technique journalisée. */
  operation: z.string().trim().min(1).max(160).optional(),
  /** Filtre exact par identifiant de corrélation. */
  correlationId: z.uuid().optional(),
  /** Filtre exact par type d’objet métier associé. */
  relatedObjectType: z.string().trim().min(1).max(120).optional(),
  /** Filtre exact par UUID de l’objet métier associé. */
  relatedObjectId: z.uuid().optional(),
  /** Filtre exact par code de capacité du catalogue. */
  capabilityCode: CapabilityCodeSchema.optional(),
  /** Filtre exact par code d’erreur normalisé. */
  errorCode: z.string().trim().min(1).max(120).optional(),
  /** Borne inclusive de date la plus ancienne, avec fuseau obligatoire. */
  from: exchangeDateSchema.optional(),
  /** Borne inclusive de date la plus récente, avec fuseau obligatoire. */
  to: exchangeDateSchema.optional(),
  /** Filtre par statut HTTP distant observé. */
  httpStatus: z.coerce.number().int().min(100).max(599).optional(),
} satisfies z.ZodRawShape;

/**
 * Vérifie que l’intervalle de dates est cohérent avant la requête SQL.
 *
 * @param query Bornes de date validées par Zod.
 * @param context Contexte de raffinage recevant une éventuelle erreur.
 */
function validateDateRange(
  query: { from?: string; to?: string },
  context: z.RefinementCtx,
): void {
  if (query.from && query.to && Date.parse(query.from) > Date.parse(query.to)) {
    context.addIssue({
      code: 'custom',
      path: ['to'],
      message: 'La borne `to` doit être postérieure ou égale à `from`.',
    });
  }
}

/** Valide les filtres de l’index transversal des échanges. */
export const ListExchangesQuerySchema = z
  .object({
    ...commonExchangeFilters,
    /** Filtre par UUID de connexion parente. */
    connectionId: z.uuid().optional(),
  })
  .strict()
  .superRefine(validateDateRange);

/** Valide les filtres d’une liste dont la connexion est dans le chemin. */
export const ListConnectionExchangesQuerySchema = z
  .object(commonExchangeFilters)
  .strict()
  .superRefine(validateDateRange);

/** Valide l’identifiant bigint transmis comme chaîne pour préserver sa précision. */
export const ExchangeIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((value) => value.length < 19 || value <= '9223372036854775807', {
    message: 'L’identifiant doit être un entier bigint positif.',
  });

/** Filtres transversaux des échanges validés et normalisés. */
export type ListExchangesQuery = z.infer<typeof ListExchangesQuerySchema>;

/** Filtres des échanges d’une connexion validés et normalisés. */
export type ListConnectionExchangesQuery = z.infer<
  typeof ListConnectionExchangesQuerySchema
>;

/** Projection publique d’un échange, expurgée des métadonnées brutes. */
export class ExchangeResponse {
  /** Identifiant bigint encodé en chaîne afin d’éviter la perte de précision JSON. */
  @ApiProperty({
    type: String,
    format: 'int64',
    description:
      'Identifiant bigint décimal de l’échange, transmis comme chaîne pour préserver sa précision.',
    example: '1842',
  })
  id!: string;

  /** UUID de la connexion qui a participé à l’échange, ou null sans connexion. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant de la connexion d’intégration concernée.',
    example: null,
  })
  connectionId!: string | null;

  /** Code public de la connexion, ou null pour les événements sans connexion. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code stable de la connexion concernée.',
    example: null,
  })
  connectionCode!: string | null;

  /** Environnement déclaré pour la connexion, ou null sans connexion. */
  @ApiProperty({
    type: String,
    enum: ['sandbox', 'production'],
    nullable: true,
    description: 'Environnement de la connexion ayant traité l’échange.',
    example: null,
  })
  connectionEnvironment!: 'sandbox' | 'production' | null;

  /** UUID du fournisseur parent, ou null si la connexion n’en référence pas. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant du fournisseur parent, ou null.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  providerId!: string | null;

  /** Code public du fournisseur parent, ou null si absent. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code stable du fournisseur parent, ou null.',
    example: 'notchpay',
  })
  providerCode!: string | null;

  /** Sens de l’appel échangé avec le système externe. */
  @ApiProperty({
    type: String,
    enum: EXCHANGE_DIRECTIONS,
    description: 'Indique si l’échange est sortant ou entrant.',
    example: 'outbound',
  })
  direction!: (typeof EXCHANGE_DIRECTIONS)[number];

  /** Opération normalisée exécutée par l’adaptateur. */
  @ApiProperty({
    type: String,
    description: 'Nom technique de l’opération exécutée.',
    maxLength: 160,
    example: 'payment.collect',
  })
  operation!: string;

  /** UUID de corrélation partagée avec les journaux applicatifs. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant de corrélation de l’appel, ou null.',
    example: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  })
  correlationId!: string | null;

  /** Type d’objet métier rattaché, sans métadonnées supplémentaires. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Type de l’objet métier associé, ou null.',
    example: 'payment_attempt',
  })
  relatedObjectType!: string | null;

  /** UUID de l’objet métier rattaché, ou null. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant de l’objet métier associé, ou null.',
    example: '469e5527-99b3-4fea-88a0-368a83d00d80',
  })
  relatedObjectId!: string | null;

  /** Code de capacité rattaché à l’appel, ou null. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code du type de capacité concerné, ou null.',
    example: 'payment.collect',
  })
  capabilityCode!: string | null;

  /** Rang de la route exécutée, ou null hors routage. */
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Rang de la route essayée, ou null si non applicable.',
    example: 1,
  })
  routeStep!: number | null;

  /** Numéro de tentative dans l’exécution de la route. */
  @ApiProperty({
    type: Number,
    description: 'Rang de la tentative consignée dans le journal.',
    example: 1,
  })
  attemptNo!: number;

  /** Statut HTTP distant, ou null si aucun statut n’a été reçu. */
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Statut HTTP reçu du système distant, ou null.',
    minimum: 100,
    maximum: 599,
    example: 200,
  })
  httpStatus!: number | null;

  /** Code d’erreur normalisé, ou null en l’absence d’erreur. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code d’erreur stable, expurgé du message distant, ou null.',
    maxLength: 120,
    example: 'provider_timeout',
  })
  errorCode!: string | null;

  /** Durée mesurée de l’échange en millisecondes, ou null. */
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Durée de l’échange en millisecondes, ou null.',
    minimum: 0,
    example: 385,
  })
  durationMs!: number | null;

  /** Instant UTC d’écriture dans le journal. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date et heure UTC auxquelles l’échange a été enregistré.',
    example: '2026-12-16T21:16:54.550000Z',
  })
  occurredAt!: string;
}

/** Contrat OpenAPI de l’enveloppe paginée des échanges. */
export class ListExchangesResponse {
  /** Échanges de la page courante, sans payload ni métadonnées brutes. */
  @ApiProperty({
    type: () => [ExchangeResponse],
    description: 'Éléments publics de la page courante.',
  })
  items!: ExchangeResponse[];

  /** Curseur opaque à utiliser pour poursuivre, ou null en fin de liste. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Curseur de continuation opaque, ou null si la liste est terminée.',
    example:
      'eyJvY2N1cnJlZEF0IjoiMjAyNi0xMi0xNlQyMToxNjo1NC41NTAwMDBaIiwiaWQiOiIxODQyIn0',
  })
  nextCursor!: string | null;
}

/** Contrat OpenAPI des filtres d’index transversal. */
export class ListExchangesQueryDto {
  /** Taille de page; la valeur par défaut est 50, le maximum 200. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre d’éléments de la page, entre 1 et 200.',
    minimum: 1,
    maximum: 200,
    default: 50,
  })
  limit?: number;

  /** Curseur opaque renvoyé par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description:
      'Curseur opaque de continuation reçu de la réponse précédente.',
  })
  cursor?: string;

  /** UUID de connexion à inclure dans la recherche. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Limite la recherche à une connexion précise.',
  })
  connectionId?: string;

  /** Sens d’échange à inclure dans la recherche. */
  @ApiPropertyOptional({
    type: String,
    enum: EXCHANGE_DIRECTIONS,
    description: 'Filtre exact par sens entrant ou sortant.',
  })
  direction?: (typeof EXCHANGE_DIRECTIONS)[number];

  /** Opération technique à rechercher exactement. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 160,
    description: 'Filtre exact par nom d’opération.',
  })
  operation?: string;

  /** Identifiant de corrélation à rechercher. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Filtre exact par identifiant de corrélation.',
  })
  correlationId?: string;

  /** Type d’objet métier à rechercher. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 120,
    description: 'Filtre exact par type d’objet métier associé.',
  })
  relatedObjectType?: string;

  /** UUID d’objet métier à rechercher. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Filtre exact par identifiant de l’objet métier associé.',
  })
  relatedObjectId?: string;

  /** Code de capacité à rechercher. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre exact par code du catalogue des capacités.',
    example: 'payment.collect',
  })
  capabilityCode?: string;

  /** Code d’erreur normalisé à rechercher. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 120,
    description: 'Filtre exact par code d’erreur stable.',
  })
  errorCode?: string;

  /** Date minimale inclusive, au format ISO 8601 avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne minimale inclusive de la date de l’échange.',
  })
  from?: string;

  /** Date maximale inclusive, au format ISO 8601 avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne maximale inclusive de la date de l’échange.',
  })
  to?: string;

  /** Statut HTTP distant à rechercher. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 100,
    maximum: 599,
    description: 'Filtre exact par statut HTTP distant.',
  })
  httpStatus?: number;
}

/** Contrat OpenAPI des filtres d’une liste rattachée à une connexion. */
export class ListConnectionExchangesQueryDto {
  /** Taille de page; la valeur par défaut est 50, le maximum 200. */
  @ApiPropertyOptional({
    type: Number,
    description: 'Nombre d’éléments de la page, entre 1 et 200.',
    minimum: 1,
    maximum: 200,
    default: 50,
  })
  limit?: number;

  /** Curseur opaque renvoyé par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description:
      'Curseur opaque de continuation reçu de la réponse précédente.',
  })
  cursor?: string;

  /** Sens d’échange à inclure dans la recherche. */
  @ApiPropertyOptional({
    type: String,
    enum: EXCHANGE_DIRECTIONS,
    description: 'Filtre exact par sens entrant ou sortant.',
  })
  direction?: (typeof EXCHANGE_DIRECTIONS)[number];

  /** Opération technique à rechercher exactement. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 160,
    description: 'Filtre exact par nom d’opération.',
  })
  operation?: string;

  /** Identifiant de corrélation à rechercher. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Filtre exact par identifiant de corrélation.',
  })
  correlationId?: string;

  /** Type d’objet métier à rechercher. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 120,
    description: 'Filtre exact par type d’objet métier associé.',
  })
  relatedObjectType?: string;

  /** UUID d’objet métier à rechercher. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Filtre exact par identifiant de l’objet métier associé.',
  })
  relatedObjectId?: string;

  /** Code de capacité à rechercher. */
  @ApiPropertyOptional({
    type: String,
    description: 'Filtre exact par code du catalogue des capacités.',
    example: 'payment.collect',
  })
  capabilityCode?: string;

  /** Code d’erreur normalisé à rechercher. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 120,
    description: 'Filtre exact par code d’erreur stable.',
  })
  errorCode?: string;

  /** Date minimale inclusive, au format ISO 8601 avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne minimale inclusive de la date de l’échange.',
  })
  from?: string;

  /** Date maximale inclusive, au format ISO 8601 avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne maximale inclusive de la date de l’échange.',
  })
  to?: string;

  /** Statut HTTP distant à rechercher. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 100,
    maximum: 599,
    description: 'Filtre exact par statut HTTP distant.',
  })
  httpStatus?: number;
}
