/**
 * Contrats OpenAPI et validations Zod des souscriptions d’intégration de
 * la plateforme et de l’organisation active.
 *
 * Les contrats ne comportent aucune référence Vault ni donnée de paiement
 * sensible. Les prix de réponse sont des snapshots historiques.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

/** États persistés autorisés par la contrainte de la table. */
export const INTEGRATION_SUBSCRIPTION_STATUSES = [
  'pending',
  'trialing',
  'active',
  'suspended',
  'cancelled',
  'expired',
] as const;

/** Champs de filtre et pagination communs aux deux portées de lecture. */
const commonListShape = {
  /** Nombre maximal de lignes, par défaut 50 et plafonné à 200. */
  limit: z.coerce.number().int().min(1).max(200).default(50),
  /** Curseur keyset opaque renvoyé par la page précédente. */
  cursor: z.string().min(1).max(2_000).optional(),
  /** Filtre facultatif par état du cycle de vie. */
  status: z.enum(INTEGRATION_SUBSCRIPTION_STATUSES).optional(),
  /** Filtre facultatif par fournisseur d’intégration. */
  providerId: z.uuid().optional(),
} satisfies z.ZodRawShape;

/** Valide une liste tenant sans accepter d’identifiant d’organisation client. */
export const ListOrganizationSubscriptionsQuerySchema = z
  .object(commonListShape)
  .strict();

/** Valide les filtres plateforme, y compris le filtre facultatif par tenant. */
export const ListPlatformSubscriptionsQuerySchema = z
  .object({
    ...commonListShape,
    /** Identifiant d’organisation utilisable uniquement par la plateforme. */
    organizationId: z.uuid().optional(),
  })
  .strict();

/** Valide le plan choisi lors de la création d’une demande de souscription. */
export const CreateIntegrationSubscriptionSchema = z
  .object({ planId: z.uuid() })
  .strict();

/** Valide le changement de plan avant activation et avant toute charge ouverte. */
export const UpdateIntegrationSubscriptionSchema = z
  .object({ planId: z.uuid() })
  .strict();

/** Canal de paiement accepté pour l’intégration NotchPay initiale. */
export const StartSubscriptionCheckoutSchema = z
  .object({
    paymentMethod: z.literal('mobile_money'),
    payerEmail: z.email().max(254).optional(),
    payerPhone: z.e164().optional(),
  })
  .strict();

/** Filtres de liste des souscriptions de l’organisation active. */
export type ListOrganizationSubscriptionsQuery = z.infer<
  typeof ListOrganizationSubscriptionsQuerySchema
>;

/** Filtres de liste des souscriptions visibles par la plateforme. */
export type ListPlatformSubscriptionsQuery = z.infer<
  typeof ListPlatformSubscriptionsQuerySchema
>;

/** Entrée validée de création, sans organisation ni tarif contrôlé par le client. */
export type CreateIntegrationSubscriptionInput = z.infer<
  typeof CreateIntegrationSubscriptionSchema
>;

/** Entrée validée de modification du plan. */
export type UpdateIntegrationSubscriptionInput = z.infer<
  typeof UpdateIntegrationSubscriptionSchema
>;

/** Entrée validée d’initialisation du paiement mobile money. */
export type StartSubscriptionCheckoutInput = z.infer<
  typeof StartSubscriptionCheckoutSchema
>;

/** Contrat OpenAPI de création d’une souscription en attente. */
export class CreateIntegrationSubscriptionDto {
  /** UUID du plan actif appartenant au fournisseur choisi. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'Plan tarifaire actif; le fournisseur, le prix et la devise sont résolus côté serveur.',
    example: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
  })
  planId!: string;
}

/** Contrat OpenAPI de changement de plan avant activation. */
export class UpdateIntegrationSubscriptionDto {
  /** UUID du nouveau plan actif du même fournisseur. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'Nouveau plan actif du même fournisseur; seuls les plans en attente sans charge ouverte sont modifiables.',
    example: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
  })
  planId!: string;
}

/** Contrat OpenAPI du canal de paiement de la première intégration activée. */
export class StartSubscriptionCheckoutDto {
  /** Canal mobile money actuellement pris en charge par NotchPay. */
  @ApiProperty({
    type: String,
    enum: ['mobile_money'],
    description:
      'Canal de paiement accepté; les autres fournisseurs restent désactivés.',
    example: 'mobile_money',
  })
  paymentMethod!: 'mobile_money';

  /** Courriel fourni au prestataire; défaut au courriel de la session, non persisté. */
  @ApiPropertyOptional({
    type: String,
    format: 'email',
    maxLength: 254,
    description:
      'Courriel de reçu transmis uniquement au prestataire; à défaut, le courriel de la session est utilisé.',
    example: 'comptabilite@example.cm',
  })
  payerEmail?: string;

  /** Téléphone mobile transmis au prestataire, sans stockage dans la charge. */
  @ApiPropertyOptional({
    type: String,
    description: 'Téléphone E.164 mobile du payeur, non persisté par GUC.',
    example: '+237690000000',
  })
  payerPhone?: string;
}

/** Réponse publique minimale d’un webhook de paiement traité. */
export class PaymentSubscriptionWebhookResponse {
  /** Signale que l’événement a été authentifié et traité ou déjà dédupliqué. */
  @ApiProperty({
    type: Boolean,
    description: 'Vrai si le webhook a été authentifié et pris en charge.',
    example: true,
  })
  received!: true;

  /** Indique si l’identifiant d’événement avait déjà été traité. */
  @ApiProperty({
    type: Boolean,
    description: 'Vrai si cet événement signé avait déjà été traité.',
    example: false,
  })
  duplicate!: boolean;

  /** État actuel de la charge, sans données personnelles ou fournisseur brutes. */
  @ApiProperty({
    type: String,
    enum: [
      'created',
      'pending',
      'succeeded',
      'failed',
      'expired',
      'cancelled',
      'refund_required',
      'refunded',
    ],
    description: 'État interne résultant du traitement idempotent.',
    example: 'succeeded',
  })
  status!: string;
}

/** Contrat OpenAPI de pagination des souscriptions. */
export class ListOrganizationSubscriptionsQueryDto {
  /** Nombre maximal de lignes à retourner, entre 1 et 200. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Taille de page; la valeur par défaut est 50.',
    example: 50,
  })
  limit?: number;

  /** Curseur opaque de continuation renvoyé par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description: 'Curseur keyset de la page précédente.',
    example: 'eyJjcmVhdGVkQXQiOiIyMDI2LTEyLTAx...',
  })
  cursor?: string;

  /** Filtre exact par état de souscription. */
  @ApiPropertyOptional({
    type: String,
    enum: INTEGRATION_SUBSCRIPTION_STATUSES,
    description: 'Limite les résultats à un état du cycle de vie.',
    example: 'active',
  })
  status?: (typeof INTEGRATION_SUBSCRIPTION_STATUSES)[number];

  /** Filtre exact par fournisseur. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Limite les résultats à un fournisseur.',
    example: '8cbb15e0-34d2-48fd-9dcf-773c609a908f',
  })
  providerId?: string;
}

/** Contrat OpenAPI de pagination plateforme avec filtre par organisation. */
export class ListPlatformSubscriptionsQueryDto extends ListOrganizationSubscriptionsQueryDto {
  /** Filtre exact par organisation; jamais accepté par la route tenant. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Limite les résultats à une organisation.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  organizationId?: string;
}

/** Projection sûre d’une souscription, enrichie de son fournisseur et de son plan. */
export class IntegrationSubscriptionResponse {
  /** UUID de la souscription. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID de la souscription.',
    example: 'be977535-5957-40ba-9f52-2b4d7f0a3ff3',
  })
  id!: string;

  /** UUID de l’organisation propriétaire de la souscription. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description:
      'Identifiant UUID de l’organisation propriétaire; la portée tenant ne retourne que son organisation active.',
    example: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  })
  organizationId!: string;

  /** UUID du fournisseur auquel la souscription donne accès. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur d’intégration.',
    example: '8cbb15e0-34d2-48fd-9dcf-773c609a908f',
  })
  providerId!: string;

  /** Code stable du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Code stable du fournisseur d’intégration.',
    example: 'cm_dgi_atom',
  })
  providerCode!: string;

  /** Nom lisible du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Nom affiché du fournisseur.',
    example: 'DGI AToM',
  })
  providerName!: string;

  /** UUID du plan souscrit. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du plan tarifaire.',
    example: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
  })
  planId!: string;

  /** Code stable du plan souscrit. */
  @ApiProperty({
    type: String,
    description: 'Code stable du plan tarifaire.',
    example: 'standard-monthly',
  })
  planCode!: string;

  /** Nom lisible du plan souscrit. */
  @ApiProperty({
    type: String,
    description: 'Nom affiché du plan tarifaire.',
    example: 'Standard mensuel',
  })
  planName!: string;

  /** Montant exact stocké en `numeric(18,2)`, sérialisé sous forme de chaîne. */
  @ApiProperty({
    type: String,
    pattern: '^(?:0|[1-9]\\d{0,15})(?:\\.\\d{1,2})?$',
    description:
      'Montant exact du plan, sérialisé sous forme décimale textuelle.',
    example: '12500.00',
  })
  priceAmount!: string;

  /** Devise ISO 4217 associée au prix. */
  @ApiProperty({
    type: String,
    minLength: 3,
    maxLength: 3,
    description: 'Code devise ISO 4217 du plan.',
    example: 'XAF',
  })
  priceCurrency!: string;

  /** Périodicité de facturation du plan. */
  @ApiProperty({
    type: String,
    enum: ['one_time', 'monthly', 'annual', 'usage'],
    description: 'Périodicité de facturation du plan.',
    example: 'monthly',
  })
  billingInterval!: 'one_time' | 'monthly' | 'annual' | 'usage';

  /** Capacités comprises dans le plan. */
  @ApiProperty({
    type: [String],
    description: 'Codes des capacités d’intégration comprises dans le plan.',
    example: ['tax.declaration.submit', 'payment.collect'],
  })
  includedCapabilities!: string[];

  /** État actuel du cycle de vie de la souscription. */
  @ApiProperty({
    type: String,
    enum: INTEGRATION_SUBSCRIPTION_STATUSES,
    description: 'État courant du cycle de vie de la souscription.',
    example: 'active',
  })
  status!: (typeof INTEGRATION_SUBSCRIPTION_STATUSES)[number];

  /** Horodatage de la demande de souscription. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date de création de la souscription.',
    example: '2026-12-01T10:15:00.000Z',
  })
  subscribedAt!: string;

  /** Horodatage d’activation, ou `null` avant activation. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Date d’activation, ou null si la souscription n’est pas activée.',
    example: '2026-12-02T10:15:00.000Z',
  })
  activatedAt!: string | null;

  /** Fin de l’essai, ou `null` si aucun essai n’est prévu. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Fin de la période d’essai, ou null si elle ne s’applique pas.',
    example: null,
  })
  trialEndsAt!: string | null;

  /** Fin de la période courante, ou `null` si le plan est sans échéance. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Fin de la période courante, ou null si elle ne s’applique pas.',
    example: '2027-01-01T10:15:00.000Z',
  })
  currentPeriodEnd!: string | null;

  /** Horodatage d’annulation, ou `null` tant que la souscription n’est pas annulée. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Date d’annulation, ou null si la souscription n’est pas annulée.',
    example: null,
  })
  cancelledAt!: string | null;

  /** Horodatage de création utilisé pour l’ordre et la pagination keyset. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Date de création, utilisée pour le tri stable de la liste.',
    example: '2026-12-01T10:15:00.000Z',
  })
  createdAt!: string;
}

/** Réponse d’initialisation d’une charge de souscription. */
export class SubscriptionCheckoutResponse {
  /** Souscription persistée en attente; elle ne devient active qu’après vérification serveur. */
  @ApiProperty({
    type: () => IntegrationSubscriptionResponse,
    description:
      'Projection tenant de la souscription après préparation du paiement.',
  })
  subscription!: IntegrationSubscriptionResponse;

  /** UUID de la charge interne à afficher dans l’interface de suivi. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Identifiant de charge interne, sans identifiant de coffre.',
    example: null,
  })
  chargeId!: string | null;

  /** URL HTTPS hébergée par le prestataire, ou null si le plan est gratuit. */
  @ApiProperty({
    type: String,
    format: 'uri',
    nullable: true,
    description:
      'URL HTTPS du paiement hébergé par le prestataire; null pour un plan sans frais.',
    example: 'https://pay.notchpay.co/checkout/opaque-reference',
  })
  checkoutUrl!: string | null;
}

/** Enveloppe paginée commune aux deux contrôleurs de lecture. */
export class ListIntegrationSubscriptionsResponse {
  /** Souscriptions de la page courante. */
  @ApiProperty({
    type: [IntegrationSubscriptionResponse],
    description: 'Souscriptions de la page courante.',
  })
  items!: IntegrationSubscriptionResponse[];

  /** Curseur de continuation, ou `null` lorsque la liste est terminée. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Curseur à transmettre pour lire la page suivante, ou null.',
    example: null,
  })
  nextCursor!: string | null;
}
