/*** Rôle : contrats runtime et OpenAPI de l'administration plateforme des
 * règles fiscales versionnées.
 *
 * Une règle rattache un type d'obligation à un jeu de règles et conserve
 * l'applicabilité, la formule déclarative et la règle d'échéance en JSON.
 * Ces objets sont des données de configuration, jamais du code exécutable.
 * La forme interne des expressions est contrôlée par le tax-engine lors des
 * tests et par le workflow de validation avant publication.
 *
 * Les schémas sont stricts : les identifiants générés, les horodatages et les
 * champs de contexte ne sont pas modifiables par le client. Les bornes
 * métier de statut et d'immuabilité restent également imposées par le
 * service et les contraintes PostgreSQL.
 *
 * Ressources DB représentées : `tax_rules`, `tax_obligation_types`.
 * Migrations d'origine : `0005_tax_reference`, `0010_guards_views`,
 * `0013_cemac_multicountry`, `0047_tax_obligation_type_catalog`.
 */
import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { z } from 'zod';
import { RULE_SET_STATUSES } from '../rule-sets/rule-sets.dto';

/** JSON objet transmis au moteur fiscal; les fonctions et valeurs non JSON sont interdites. */
export const TaxJsonObjectSchema = z.record(z.string(), z.unknown());

const CALCULATOR_CODES = [
  'progressive_standard',
  'progressive_with_fixed',
  'social_contribution',
  'corporate_tax',
  'vat_standard',
  'percentage_with_regime',
  'simple_percentage',
] as const;

const CalculatorNumberSchema = z.union([
  z.number().finite(),
  z.string().regex(/^-?\d+(?:\.\d+)?$/),
]);

/** Règle de calcul et paramètres d'exception persistés sur une règle. */
export const TaxRuleCalculatorSchema = z
  .object({
    code: z.enum(CALCULATOR_CODES),
    standardRate: CalculatorNumberSchema.nullable().optional(),
    minimumAmount: CalculatorNumberSchema.nullable().optional(),
    minimumRate: CalculatorNumberSchema.nullable().optional(),
    minimumBase: z
      .enum([
        'turnover',
        'monthly_turnover',
        'annual_turnover',
        'taxable_profit',
      ])
      .nullable()
      .optional(),
    atRate: CalculatorNumberSchema.nullable().optional(),
    reducedRate: CalculatorNumberSchema.nullable().optional(),
    reducedRateCondition: TaxJsonObjectSchema.nullable().optional(),
    exemptionRules: TaxJsonObjectSchema.nullable().optional(),
  })
  .strict()
  .superRefine((calculator, context) => {
    const hasStandardRate =
      calculator.standardRate !== undefined && calculator.standardRate !== null;
    const requiresStandardRate = [
      'corporate_tax',
      'percentage_with_regime',
    ].includes(calculator.code);
    if (requiresStandardRate !== hasStandardRate) {
      context.addIssue({
        code: 'custom',
        path: ['standardRate'],
        message: requiresStandardRate
          ? 'standardRate est requis pour ce calculateur.'
          : 'standardRate ne s’applique pas à ce calculateur.',
      });
    }
    const hasMinimumRate =
      calculator.minimumRate !== undefined && calculator.minimumRate !== null;
    const hasMinimumBase =
      calculator.minimumBase !== undefined && calculator.minimumBase !== null;
    if (hasMinimumRate !== hasMinimumBase) {
      context.addIssue({
        code: 'custom',
        path: ['minimumBase'],
        message: 'minimumRate et minimumBase doivent être définis ensemble.',
      });
    }
    const hasReducedRate =
      calculator.reducedRate !== undefined && calculator.reducedRate !== null;
    const hasReducedCondition =
      calculator.reducedRateCondition !== undefined &&
      calculator.reducedRateCondition !== null;
    if (hasReducedRate !== hasReducedCondition) {
      context.addIssue({
        code: 'custom',
        path: ['reducedRateCondition'],
        message:
          'reducedRate et reducedRateCondition doivent être définis ensemble.',
      });
    }
  });

export type TaxRuleCalculatorInput = z.infer<typeof TaxRuleCalculatorSchema>;

/**
 * Portée déclarative d'une règle fiscale.
 *
 * `country_code` cible une juridiction; `regimeCodes` restreint la règle aux
 * régimes indiqués. `tax_type` et `transaction_type` précisent la nature
 * fiscale et l'opération concernée. Le contrat d'écriture reste strict: toute
 * nouvelle clé doit être ajoutée et interprétée avant d'être acceptée.
 */
export const TaxRuleApplicabilitySchema = z
  .object({
    country_code: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    regimeCodes: z
      .array(z.string().regex(/^[a-z0-9_]+$/))
      .min(1)
      .max(100)
      .optional(),
    tax_type: z.string().trim().min(1).max(80).optional(),
    transaction_type: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

const TAX_RULE_APPLICABILITY_OPENAPI_PROPERTIES = {
  country_code: {
    type: 'string',
    pattern: '^[A-Z]{2}$',
    description: 'Code ISO 3166-1 alpha-2 du pays ciblé.',
  },
  regimeCodes: {
    type: 'array',
    minItems: 1,
    maxItems: 100,
    items: { type: 'string', pattern: '^[a-z0-9_]+$' },
    description: 'Codes de régimes autorisés; absent pour tous les régimes.',
  },
  tax_type: {
    type: 'string',
    minLength: 1,
    maxLength: 80,
    description: 'Nature fiscale ciblée, par exemple `patente`.',
  },
  transaction_type: {
    type: 'string',
    minLength: 1,
    maxLength: 80,
    description:
      'Nature de l’opération ciblée, par exemple `sale`, `income` ou `annual_result`.',
  },
} as const;

/** Règle d'échéance actuellement prise en charge par le générateur. */
export const TaxDueDateRuleSchema = z
  .object({
    type: z.literal('day_of_next_month'),
    day: z.number().int().min(1).max(28),
  })
  .strict();

/** Filtre strictement positif; les recherches sont bornées à 200 résultats. */
const PageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().min(1).max(2048).optional(),
});

/** Champs autorisés à la création d'une règle encore en brouillon. */
export const CreateRuleSchema = z
  .object({
    ruleSetId: z.uuid(),
    obligationTypeId: z.uuid(),
    applicability: TaxRuleApplicabilitySchema.optional().default({}),
    formula: TaxJsonObjectSchema,
    calculator: TaxRuleCalculatorSchema.nullable().optional(),
    dueDateRule: TaxDueDateRuleSchema,
  })
  .strict();

/** Seuls les objets de définition d'une règle sont modifiables en brouillon. */
export const UpdateRuleSchema = z
  .object({
    applicability: TaxRuleApplicabilitySchema.optional(),
    formula: TaxJsonObjectSchema.optional(),
    calculator: TaxRuleCalculatorSchema.nullable().optional(),
    dueDateRule: TaxDueDateRuleSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  });

/** Filtres de recherche du catalogue des règles, avec pagination keyset. */
export const ListRulesQuerySchema = PageQuerySchema.extend({
  ruleSetId: z.uuid().optional(),
  obligationTypeId: z.uuid().optional(),
  countryCode: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  calculatorCode: z.enum(CALCULATOR_CODES).optional(),
  ruleSetStatus: z.enum(RULE_SET_STATUSES).optional(),
  q: z.string().trim().min(1).max(120).optional(),
}).strict();

/** Commande validée pour créer une règle. */
export type CreateRuleDto = z.infer<typeof CreateRuleSchema>;
/** Commande validée pour modifier une règle en brouillon. */
export type UpdateRuleDto = z.infer<typeof UpdateRuleSchema>;
/** Filtres validés de la liste des règles. */
export type ListRulesQuery = z.infer<typeof ListRulesQuerySchema>;

/** Projection API d'une règle et du type d'obligation auquel elle s'applique. */
export class RuleResponse {
  @ApiProperty({
    format: 'uuid',
    description: 'Identifiant unique de la règle.',
  })
  id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Jeu de règles contenant cette règle.',
  })
  ruleSetId!: string;

  @ApiProperty({ format: 'uuid', description: 'Type d’obligation ciblé.' })
  obligationTypeId!: string;

  @ApiProperty({ description: 'Code stable du type d’obligation.' })
  obligationCode!: string;

  @ApiProperty({ description: 'Libellé du type d’obligation.' })
  obligationLabel!: string;

  @ApiProperty({
    type: 'object',
    properties: TAX_RULE_APPLICABILITY_OPENAPI_PROPERTIES,
    additionalProperties: true,
    description:
      'Critères déclaratifs reconnus. Une réponse peut aussi conserver des champs historiques présents en base.',
  })
  applicability!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Expression de calcul interprétée par tax-engine; aucun code arbitraire.',
  })
  formula!: Record<string, unknown>;

  @ApiPropertyOptional({
    type: () => RuleCalculatorResponse,
    nullable: true,
    description:
      'Calculateur associé et ses exceptions de taux, seuil ou exonération.',
  })
  calculator!: RuleCalculatorResponse | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Expression structurée déterminant la date d’échéance.',
  })
  dueDateRule!: Record<string, unknown>;

  @ApiProperty({ format: 'date-time', description: 'Date de création UTC.' })
  createdAt!: string;
}

/** Projection OpenAPI des métadonnées de calculateur d'une règle. */
export class RuleCalculatorResponse {
  @ApiProperty({ enum: CALCULATOR_CODES })
  code!: (typeof CALCULATOR_CODES)[number];

  @ApiProperty({ type: 'object', additionalProperties: true })
  config!: Record<string, unknown>;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Taux normal du calculateur; utilisé comme repli lorsque la condition de taux réduit ne correspond pas.',
  })
  standardRate!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  minimumAmount!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  minimumRate!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  minimumBase!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  atRate!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  reducedRate!: string | null;

  @ApiPropertyOptional({
    type: 'object',
    nullable: true,
    additionalProperties: true,
  })
  reducedRateCondition!: Record<string, unknown> | null;

  @ApiPropertyOptional({
    type: 'object',
    nullable: true,
    additionalProperties: true,
  })
  exemptionRules!: Record<string, unknown> | null;
}

/** Corps OpenAPI du calculateur modifiable sur un brouillon. */
export class TaxRuleCalculatorRequest {
  @ApiProperty({ enum: CALCULATOR_CODES })
  code!: (typeof CALCULATOR_CODES)[number];

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    nullable: true,
    description:
      'Obligatoire pour corporate_tax et percentage_with_regime. Taux normal appliqué lorsqu’aucune condition de taux réduit ne correspond.',
  })
  standardRate?: number | string | null;

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    nullable: true,
  })
  minimumAmount?: number | string | null;

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    nullable: true,
  })
  minimumRate?: number | string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  minimumBase?: string | null;

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    nullable: true,
  })
  atRate?: number | string | null;

  @ApiPropertyOptional({
    oneOf: [{ type: 'number' }, { type: 'string' }],
    nullable: true,
  })
  reducedRate?: number | string | null;

  @ApiPropertyOptional({
    type: 'object',
    nullable: true,
    additionalProperties: true,
  })
  reducedRateCondition?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    type: 'object',
    nullable: true,
    additionalProperties: true,
  })
  exemptionRules?: Record<string, unknown> | null;
}

/** Réponse paginée de recherche des règles. */
export class ListRulesResponseDto {
  @ApiProperty({ type: [RuleResponse] })
  items!: RuleResponse[];

  @ApiPropertyOptional({
    type: String,
    description: 'Curseur opaque de la page suivante, ou null en fin de liste.',
    nullable: true,
  })
  nextCursor!: string | null;
}

/** Corps HTTP de création, conservé distinct du type runtime Zod. */
export class CreateRuleRequest extends OmitType(RuleResponse, [
  'id',
  'obligationCode',
  'obligationLabel',
  'createdAt',
  'calculator',
] as const) {
  @ApiProperty({ format: 'uuid' })
  override ruleSetId!: string;

  @ApiProperty({ format: 'uuid' })
  override obligationTypeId!: string;

  @ApiPropertyOptional({
    type: 'object',
    properties: TAX_RULE_APPLICABILITY_OPENAPI_PROPERTIES,
    additionalProperties: false,
    default: {},
    description:
      'Critères d’applicabilité explicitement pris en charge par le générateur.',
  })
  override applicability!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Formule déclarative sans code exécutable.',
  })
  override formula!: Record<string, unknown>;

  @ApiPropertyOptional({ type: TaxRuleCalculatorRequest, nullable: true })
  calculator?: TaxRuleCalculatorInput | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Règle déclarative de calcul de l’échéance.',
  })
  override dueDateRule!: Record<string, unknown>;
}

/** Corps HTTP partiel de modification d'une règle en brouillon. */
export class UpdateRuleRequest extends PartialType(
  OmitType(RuleResponse, [
    'id',
    'ruleSetId',
    'obligationTypeId',
    'obligationCode',
    'obligationLabel',
    'createdAt',
    'calculator',
  ] as const),
) {
  @ApiPropertyOptional({ type: TaxRuleCalculatorRequest, nullable: true })
  calculator?: TaxRuleCalculatorInput | null;

  @ApiPropertyOptional({
    type: 'object',
    properties: TAX_RULE_APPLICABILITY_OPENAPI_PROPERTIES,
    additionalProperties: false,
    description:
      'Critères d’applicabilité explicitement pris en charge par le générateur.',
  })
  override applicability?: Record<string, unknown>;
}

/** Paramètres HTTP de liste, reflétant les filtres validés par Zod. */
export class ListRulesQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  limit?: number;

  @ApiPropertyOptional({
    description: 'Curseur opaque renvoyé par la page précédente.',
  })
  cursor?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  ruleSetId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  obligationTypeId?: string;

  @ApiPropertyOptional({
    pattern: '^[A-Z]{2}$',
    description: 'Code ISO alpha-2 du pays du jeu de règles.',
  })
  countryCode?: string;

  @ApiPropertyOptional({
    enum: CALCULATOR_CODES,
    description: 'Code stable du calculateur associé à la règle.',
  })
  calculatorCode?: (typeof CALCULATOR_CODES)[number];

  @ApiPropertyOptional({
    enum: RULE_SET_STATUSES,
    description: 'Statut de validation du jeu parent.',
  })
  ruleSetStatus?: (typeof RULE_SET_STATUSES)[number];

  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Recherche dans le code ou le libellé de l’obligation.',
  })
  q?: string;
}
