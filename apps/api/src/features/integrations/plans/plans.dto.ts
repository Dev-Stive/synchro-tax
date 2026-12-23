/**
 * Contrats Zod et OpenAPI du catalogue de plans d’intégration de la plateforme.
 *
 * Les montants sont des chaînes décimales pour préserver la précision de
 * PostgreSQL `numeric(18,2)` lors de la sérialisation JSON.
 */
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';

import { CURRENCY_CODE_REGEX } from '../../reference/countries/countries.dto';
import { CapabilityCodeSchema } from '../capability-types/capability-types.dto';

/** Expression correspondant à la contrainte PostgreSQL des codes de plan. */
export const PLAN_CODE_PATTERN = /^[a-z0-9_-]{2,40}$/;

/** Périodicités de facturation admises par `integration_plans`. */
export const PLAN_BILLING_INTERVALS = [
  'one_time',
  'monthly',
  'annual',
  'usage',
] as const;

/** Validation exacte du montant décimal `numeric(18,2)` du plan. */
const priceAmountSchema = z
  .string()
  .regex(
    /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/,
    'Le prix doit être un nombre positif ou nul avec au plus deux décimales.',
  );

/** Validations partagées des champs modifiables à la création et à la mise à jour. */
const mutablePlanFields = {
  /** Code stable, unique chez le fournisseur et utilisé par les intégrations. */
  code: z.string().trim().regex(PLAN_CODE_PATTERN),
  /** Nom lisible du plan, borné comme dans la contrainte de la base. */
  name: z.string().trim().min(2).max(80),
  /** Texte descriptif facultatif; `null` efface la description existante. */
  description: z.string().max(20_000).nullable().optional(),
  /** Montant décimal exact, positif ou nul, avec deux décimales au plus. */
  priceAmount: priceAmountSchema,
  /** Code devise ISO 4217 référencé dans le catalogue partagé. */
  priceCurrency: z.string().regex(CURRENCY_CODE_REGEX),
  /** Périodicité de facturation admise par la table des plans. */
  billingInterval: z.enum(PLAN_BILLING_INTERVALS),
  /** Durée d’essai en jours, limitée par la contrainte PostgreSQL. */
  trialDays: z.number().int().min(0).max(365),
  /** Codes des capacités incluses; les doublons sont refusés. */
  includedCapabilities: z
    .array(CapabilityCodeSchema)
    .max(200)
    .superRefine((codes, context) => {
      if (new Set(codes).size !== codes.length) {
        context.addIssue({
          code: 'custom',
          message: 'Les codes de capacité inclus doivent être uniques.',
        });
      }
    }),
  /** Indique si les clients peuvent actuellement choisir ce plan. */
  isActive: z.boolean(),
  /** Ordre d’affichage chez le fournisseur, stocké comme `smallint`. */
  sortOrder: z.number().int().min(-32_768).max(32_767),
} satisfies z.ZodRawShape;

/** Valide la création d’un plan et applique les valeurs par défaut de la base. */
export const CreatePlanSchema = z
  .object({
    ...mutablePlanFields,
    description: mutablePlanFields.description,
    priceAmount: mutablePlanFields.priceAmount.default('0'),
    trialDays: mutablePlanFields.trialDays.default(0),
    includedCapabilities: mutablePlanFields.includedCapabilities.default([]),
    isActive: mutablePlanFields.isActive.default(true),
    sortOrder: mutablePlanFields.sortOrder.default(0),
  })
  .strict();

/** Valide une mise à jour partielle non vide sans accepter les champs protégés. */
export const UpdatePlanSchema = z
  .object(mutablePlanFields)
  .partial()
  .strict()
  .refine((plan) => Object.keys(plan).length > 0, {
    message: 'Au moins un champ du plan doit être fourni.',
  });

/** Valide les filtres et la pagination keyset des listes de plans. */
export const ListPlansQuerySchema = z
  .object({
    /** Taille de page; valeur par défaut 50, limitée à 200 lignes. */
    limit: z.coerce.number().int().min(1).max(200).default(50),
    /** Curseur opaque de continuation renvoyé par la page précédente. */
    cursor: z.string().min(1).max(2_000).optional(),
    /** Filtre exact facultatif par fournisseur sur l’index transversal. */
    providerId: z.uuid().optional(),
  })
  .strict();

/** Champs de création d’un plan après validation Zod. */
export type CreatePlanDto = z.infer<typeof CreatePlanSchema>;

/** Champs explicitement fournis dans un patch de plan validé. */
export type UpdatePlanDto = z.infer<typeof UpdatePlanSchema>;

/** Filtres de liste de plans après validation Zod. */
export type ListPlansQuery = z.infer<typeof ListPlansQuerySchema>;

/** Contrat OpenAPI du corps de création d’un plan fournisseur. */
export class CreatePlanRequest {
  /** Code stable chez le fournisseur, conforme au format de la base. */
  @ApiProperty({
    type: String,
    minLength: 2,
    maxLength: 40,
    pattern: PLAN_CODE_PATTERN.source,
    description:
      'Code stable et unique au sein du fournisseur, en minuscules avec chiffres, tirets ou underscores.',
    example: 'standard-monthly',
  })
  code!: string;

  /** Nom affiché, limité à une longueur comprise entre 2 et 80 caractères. */
  @ApiProperty({
    type: String,
    minLength: 2,
    maxLength: 80,
    description: 'Nom lisible du plan tarifaire.',
    example: 'Standard mensuel',
  })
  name!: string;

  /** Description facultative; omise pour ne rien définir, `null` pour l’effacer. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 20_000,
    nullable: true,
    description:
      'Description fonctionnelle du plan; omettre pour ne rien définir ou transmettre null pour l’effacer.',
    example: 'Accès aux déclarations et paiements courants.',
  })
  description?: string | null;

  /** Chaîne décimale exacte pour éviter les pertes de précision du `numeric(18,2)`. */
  @ApiPropertyOptional({
    type: String,
    pattern: '^(?:0|[1-9]\\d{0,15})(?:\\.\\d{1,2})?$',
    default: '0',
    description:
      'Montant décimal non négatif sous forme de chaîne, avec au plus deux décimales; défaut 0.',
    example: '12500.00',
  })
  priceAmount?: string;

  /** Devise ISO 4217 référencée dans le catalogue partagé. */
  @ApiProperty({
    type: String,
    minLength: 3,
    maxLength: 3,
    pattern: CURRENCY_CODE_REGEX.source,
    description:
      'Code devise ISO 4217 en majuscules; la devise doit exister dans le référentiel.',
    example: 'XAF',
  })
  priceCurrency!: string;

  /** Périodicité de facturation prise en charge par `integration_plans`. */
  @ApiProperty({
    type: String,
    enum: PLAN_BILLING_INTERVALS,
    description: 'Périodicité de facturation appliquée à ce plan.',
    example: 'monthly',
  })
  billingInterval!: (typeof PLAN_BILLING_INTERVALS)[number];

  /** Nombre de jours d’essai gratuit; la valeur par défaut est zéro. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 0,
    maximum: 365,
    default: 0,
    description: 'Durée d’essai gratuite en jours.',
    example: 14,
  })
  trialDays?: number;

  /** Codes du catalogue des capacités incluses dans ce plan. */
  @ApiPropertyOptional({
    type: [String],
    maxItems: 200,
    description:
      'Codes uniques des types de capacité inclus; chaque code suit le format du référentiel de capacités.',
    example: ['tax.declare', 'payment.collect'],
  })
  includedCapabilities?: string[];

  /** Disponibilité du plan; active par défaut. */
  @ApiPropertyOptional({
    type: Boolean,
    default: true,
    description: 'Indique si ce plan est actuellement disponible.',
    example: true,
  })
  isActive?: boolean;

  /** Ordre d’affichage chez le fournisseur; la valeur par défaut est zéro. */
  @ApiPropertyOptional({
    type: Number,
    minimum: -32_768,
    maximum: 32_767,
    default: 0,
    description: 'Ordre d’affichage dans les listes du fournisseur.',
    example: 10,
  })
  sortOrder?: number;
}

/** Contrat OpenAPI du corps non vide de mise à jour partielle d’un plan. */
export class UpdatePlanRequest {
  /** Nouveau code stable, unique au sein du fournisseur. */
  @ApiPropertyOptional({
    type: String,
    minLength: 2,
    maxLength: 40,
    pattern: PLAN_CODE_PATTERN.source,
    description: 'Nouveau code stable unique au sein du fournisseur.',
    example: 'standard-monthly',
  })
  code?: string;

  /** Nouveau nom affiché aux utilisateurs. */
  @ApiPropertyOptional({
    type: String,
    minLength: 2,
    maxLength: 80,
    description: 'Nouveau nom lisible du plan.',
    example: 'Standard mensuel',
  })
  name?: string;

  /** Nouvelle description; `null` efface la valeur enregistrée. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 20_000,
    nullable: true,
    description: 'Nouvelle description; null efface la description actuelle.',
    example: 'Accès aux déclarations et paiements courants.',
  })
  description?: string | null;

  /** Nouveau montant décimal exact exprimé sous forme de chaîne. */
  @ApiPropertyOptional({
    type: String,
    pattern: '^(?:0|[1-9]\\d{0,15})(?:\\.\\d{1,2})?$',
    description: 'Nouveau montant décimal exact, exprimé sous forme de chaîne.',
    example: '12500.00',
  })
  priceAmount?: string;

  /** Nouveau code devise ISO 4217 du prix. */
  @ApiPropertyOptional({
    type: String,
    minLength: 3,
    maxLength: 3,
    pattern: CURRENCY_CODE_REGEX.source,
    description: 'Nouveau code devise ISO 4217 existant dans le référentiel.',
    example: 'XAF',
  })
  priceCurrency?: string;

  /** Nouvelle périodicité de facturation. */
  @ApiPropertyOptional({
    type: String,
    enum: PLAN_BILLING_INTERVALS,
    description: 'Nouvelle périodicité de facturation.',
    example: 'annual',
  })
  billingInterval?: (typeof PLAN_BILLING_INTERVALS)[number];

  /** Nouvelle durée d’essai en jours. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 0,
    maximum: 365,
    description: 'Nouvelle durée d’essai gratuite en jours.',
    example: 14,
  })
  trialDays?: number;

  /** Nouvelle liste des codes de types de capacité inclus. */
  @ApiPropertyOptional({
    type: [String],
    maxItems: 200,
    description: 'Nouvelle liste de codes de capacités inclus.',
    example: ['tax.declare', 'payment.collect'],
  })
  includedCapabilities?: string[];

  /** Active ou désactive la disponibilité actuelle du plan. */
  @ApiPropertyOptional({
    type: Boolean,
    description: 'Active ou désactive ce plan.',
    example: false,
  })
  isActive?: boolean;

  /** Nouvel ordre d’affichage chez le fournisseur. */
  @ApiPropertyOptional({
    type: Number,
    minimum: -32_768,
    maximum: 32_767,
    description: 'Nouvel ordre d’affichage.',
    example: 10,
  })
  sortOrder?: number;
}

/** Projection publique explicite d’un plan d’intégration. */
export class PlanResponse {
  /** UUID primaire de la ligne du plan. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du plan.',
    example: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  })
  id!: string;

  /** UUID du fournisseur propriétaire du plan. */
  @ApiProperty({
    type: String,
    format: 'uuid',
    description: 'Identifiant UUID du fournisseur parent.',
    example: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  })
  providerId!: string;

  /** Code stable, unique au sein du fournisseur. */
  @ApiProperty({
    type: String,
    description: 'Code stable unique dans le fournisseur.',
    example: 'standard-monthly',
  })
  code!: string;

  /** Nom lisible du plan tarifaire. */
  @ApiProperty({
    type: String,
    description: 'Nom lisible du plan.',
    example: 'Standard mensuel',
  })
  name!: string;

  /** Description du plan, ou `null` si elle n’est pas renseignée. */
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Description du plan, ou null si aucune n’est configurée.',
    example: 'Accès aux déclarations et paiements courants.',
  })
  description!: string | null;

  /** Montant décimal exact sérialisé sous forme de chaîne. */
  @ApiProperty({
    type: String,
    description:
      'Montant exact stocké en numeric(18,2), sérialisé comme chaîne.',
    example: '12500.00',
  })
  priceAmount!: string;

  /** Code ISO 4217 de la devise du prix. */
  @ApiProperty({
    type: String,
    pattern: CURRENCY_CODE_REGEX.source,
    description: 'Devise ISO 4217 du montant.',
    example: 'XAF',
  })
  priceCurrency!: string;

  /** Périodicité de facturation du plan. */
  @ApiProperty({
    type: String,
    enum: PLAN_BILLING_INTERVALS,
    description: 'Périodicité de facturation.',
    example: 'monthly',
  })
  billingInterval!: (typeof PLAN_BILLING_INTERVALS)[number];

  /** Durée de l’essai gratuit en jours. */
  @ApiProperty({
    type: Number,
    description: 'Durée de l’essai gratuit en jours.',
    example: 14,
  })
  trialDays!: number;

  /** Types de capacité rendus disponibles par ce plan. */
  @ApiProperty({
    type: [String],
    description: 'Codes des capacités incluses dans le plan.',
    example: ['tax.declare', 'payment.collect'],
  })
  includedCapabilities!: string[];

  /** Indique si les clients peuvent actuellement souscrire à ce plan. */
  @ApiProperty({
    type: Boolean,
    description: 'Indique si le plan est disponible à la souscription.',
    example: true,
  })
  isActive!: boolean;

  /** Ordre d’affichage relatif aux autres plans du fournisseur. */
  @ApiProperty({
    type: Number,
    description: 'Ordre d’affichage relatif aux autres plans du fournisseur.',
    example: 10,
  })
  sortOrder!: number;

  /** Immutable server-generated creation timestamp. */
  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'Horodatage UTC de création.',
    example: '2026-09-10T08:30:00.000Z',
  })
  createdAt!: string;
}

/** Enveloppe OpenAPI des listes de plans paginées par curseur. */
export class ListPlansResponse {
  /** Projections des plans présents sur la page courante. */
  @ApiProperty({
    type: [PlanResponse],
    description: 'Plans correspondant à la page et au filtre courant.',
  })
  items!: PlanResponse[];

  /** Curseur de continuation, ou `null` lorsque la liste est terminée. */
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Curseur opaque à transmettre à la requête suivante, ou null en fin de liste.',
    example: null,
  })
  nextCursor!: string | null;
}

/** Paramètres OpenAPI des listes globales et des plans d’un fournisseur. */
export class ListPlansQueryDto {
  /** Nombre maximal de plans retournés sur cette page. */
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 200,
    default: 50,
    description: 'Nombre maximal de plans retournés (défaut 50, maximum 200).',
    example: 50,
  })
  limit?: number;

  /** Curseur opaque renvoyé par la page précédente. */
  @ApiPropertyOptional({
    type: String,
    maxLength: 2_000,
    description: 'Curseur opaque retourné par la page précédente.',
  })
  cursor?: string;

  /** Filtre exact facultatif par fournisseur dans l’index transversal. */
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'Filtre exact par UUID fournisseur sur l’index transversal des plans.',
    example: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  })
  providerId?: string;
}
