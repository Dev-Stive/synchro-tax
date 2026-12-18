/**
 * Contrats Zod et OpenAPI du journal des webhooks d’intégration reçus.
 *
 * Les événements sont insérés par les contrôleurs webhook, dédupliqués par
 * connexion et identifiant fournisseur, puis conservés par la base. Cette
 * API d’administration est en lecture seule : elle n’expose jamais `payload`
 * ni le texte libre de `processing_error`, qui peuvent contenir des données
 * personnelles, des secrets ou des détails internes.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

/** Valide un horodatage ISO avec fuseau pour les bornes de recherche. */
const eventDateSchema = z.iso.datetime({ offset: true });

/** Filtres partagés par les listes globale et rattachée à une connexion. */
const commonInboundEventFilters = {
  /** Taille de page bornée, avec une valeur par défaut de 50. */
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Curseur opaque de la page précédente, limité en taille. */
  cursor: z.string().min(1).max(2_000).optional(),
  /** Filtre exact par nom normalisé d’événement. */
  eventType: z.string().trim().min(1).max(160).optional(),
  /** Filtre par vérification de signature encodé en chaîne dans l’URL. */
  signatureVerified: z.enum(['true', 'false']).optional(),
  /** Filtre selon l’avancement du traitement persistant. */
  processingStatus: z.enum(['pending', 'processed', 'failed']).optional(),
  /** Borne inclusive la plus ancienne de réception. */
  from: eventDateSchema.optional(),
  /** Borne inclusive la plus récente de réception. */
  to: eventDateSchema.optional(),
} satisfies z.ZodRawShape;

/**
 * Vérifie que l’intervalle de réception est cohérent.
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

/** Valide les filtres de l’index transversal des événements entrants. */
export const ListInboundEventsQuerySchema = z
  .object({
    ...commonInboundEventFilters,
    /** Connexion dont les événements doivent être listés. */
    connectionId: z.uuid().optional(),
  })
  .strict()
  .superRefine(validateDateRange);

/** Valide les filtres d’une liste dont la connexion est dans le chemin. */
export const ListConnectionInboundEventsQuerySchema = z
  .object(commonInboundEventFilters)
  .strict()
  .superRefine(validateDateRange);

/** Valide un identifiant bigint positif sans conversion en nombre JavaScript. */
export const InboundEventIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((value) => value.length < 19 || value <= '9223372036854775807', {
    message: 'L’identifiant doit être un entier bigint positif.',
  });

/** Filtres transversaux validés et normalisés. */
export type ListInboundEventsQuery = z.infer<
  typeof ListInboundEventsQuerySchema
>;

/** Filtres validés pour les événements d’une connexion donnée. */
export type ListConnectionInboundEventsQuery = z.infer<
  typeof ListConnectionInboundEventsQuerySchema
>;

/** Projection publique d’un événement entrant, expurgée du contenu libre. */
export class InboundEventResponse {
  /** Identifiant bigint encodé en chaîne pour préserver sa précision. */
  @ApiProperty({
    type: String,
    format: 'int64',
    description:
      'Identifiant bigint décimal de l’événement, transmis comme chaîne pour préserver sa précision.',
    example: '9274',
  })
  id!: string;

  /** UUID de la connexion ayant reçu l’événement. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant de la connexion d’intégration concernée.',
    example: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  })
  connectionId!: string;

  /** Code public de la connexion, jamais sa référence Vault. */
  @ApiProperty({
    type: String,
    description: 'Code stable de la connexion ayant reçu l’événement.',
    example: 'notchpay-production',
  })
  connectionCode!: string;

  /** Environnement déclaré pour la connexion. */
  @ApiProperty({
    type: String,
    enum: ['sandbox', 'production'],
    description: 'Environnement de la connexion ayant reçu l’événement.',
    example: 'production',
  })
  connectionEnvironment!: 'sandbox' | 'production';

  /** UUID du fournisseur parent, ou null si non renseigné. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant du fournisseur parent, ou null.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  providerId!: string | null;

  /** Code public du fournisseur parent, ou null si non renseigné. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Code stable du fournisseur parent, ou null.',
    example: 'notchpay',
  })
  providerCode!: string | null;

  /** Identifiant de déduplication émis par le fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Identifiant externe utilisé pour dédupliquer le webhook.',
    maxLength: 255,
    example: 'evt_01JH7D1KQ2M7',
  })
  providerEventId!: string;

  /** Type normalisé du webhook reçu. */
  @ApiProperty({
    type: String,
    description: 'Nom normalisé du type d’événement reçu.',
    maxLength: 160,
    example: 'payment.succeeded',
  })
  eventType!: string;

  /** Indique si le contrôleur webhook a vérifié la signature reçue. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si la signature du webhook a été vérifiée.',
    example: true,
  })
  signatureVerified!: boolean;

  /** Date de réception persistée dans le journal. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date et heure UTC de réception du webhook.',
    example: '2026-12-16T21:16:54.550000Z',
  })
  receivedAt!: string;

  /** Date de fin de traitement, ou null si le traitement reste en attente. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Date de fin de traitement, ou null si non traité.',
    example: '2026-12-16T21:16:55.010000Z',
  })
  processedAt!: string | null;

  /** État calculé à partir du résultat persistant, sans exposer l’erreur. */
  @ApiProperty({
    type: String,
    enum: ['pending', 'processed', 'failed'],
    description:
      'État calculé : en attente, terminé sans erreur ou en échec; le message interne reste masqué.',
    example: 'processed',
  })
  processingStatus!: 'pending' | 'processed' | 'failed';
}

/** Contrat OpenAPI de l’enveloppe paginée des événements entrants. */
export class ListInboundEventsResponse {
  /** Événements de la page courante, sans charge JSON brute. */
  @ApiProperty({
    type: () => [InboundEventResponse],
    description: 'Éléments publics de la page courante.',
  })
  items!: InboundEventResponse[];

  /** Curseur opaque de continuation, ou null en fin de liste. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Curseur opaque de continuation, ou null si la liste est terminée.',
    example:
      'eyJyZWNlaXZlZEF0IjoiMjAyNi0xMi0xNlQyMToxNjo1NC41NTAwMDBaIiwiaWQiOiI5Mjc0In0',
  })
  nextCursor!: string | null;
}

/** Contrat OpenAPI des filtres de l’index transversal. */
export class ListInboundEventsQueryDto {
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

  /** Nom d’événement à rechercher exactement. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 160,
    description: 'Filtre exact par type d’événement normalisé.',
  })
  eventType?: string;

  /** Filtre d’état de vérification de signature. */
  @ApiPropertyOptional({
    type: String,
    enum: ['true', 'false'],
    description: 'Filtre selon la vérification de la signature du webhook.',
  })
  signatureVerified?: 'true' | 'false';

  /** Filtre d’avancement du traitement. */
  @ApiPropertyOptional({
    type: String,
    enum: ['pending', 'processed', 'failed'],
    description:
      'État du traitement : en attente, terminé sans erreur ou en échec.',
  })
  processingStatus?: 'pending' | 'processed' | 'failed';

  /** Date minimale inclusive de réception, avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne minimale inclusive de réception.',
  })
  from?: string;

  /** Date maximale inclusive de réception, avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne maximale inclusive de réception.',
  })
  to?: string;
}

/** Contrat OpenAPI des filtres d’une liste rattachée à une connexion. */
export class ListConnectionInboundEventsQueryDto {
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

  /** Nom d’événement à rechercher exactement. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 160,
    description: 'Filtre exact par type d’événement normalisé.',
  })
  eventType?: string;

  /** Filtre d’état de vérification de signature. */
  @ApiPropertyOptional({
    type: String,
    enum: ['true', 'false'],
    description: 'Filtre selon la vérification de la signature du webhook.',
  })
  signatureVerified?: 'true' | 'false';

  /** Filtre d’avancement du traitement. */
  @ApiPropertyOptional({
    type: String,
    enum: ['pending', 'processed', 'failed'],
    description:
      'État du traitement : en attente, terminé sans erreur ou en échec.',
  })
  processingStatus?: 'pending' | 'processed' | 'failed';

  /** Date minimale inclusive de réception, avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne minimale inclusive de réception.',
  })
  from?: string;

  /** Date maximale inclusive de réception, avec fuseau. */
  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    description: 'Borne maximale inclusive de réception.',
  })
  to?: string;
}
