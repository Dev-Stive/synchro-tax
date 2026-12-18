/**
 * Rôle : contrats runtime Zod et modèles OpenAPI des cas de test associés
 * aux règles fiscales.
 *
 * Un cas contient un nom unique par règle, un objet d'entrées et un objet
 * d'attendus. Ces données servent à vérifier le contrat declaratif par
 * `tax-engine`; elles ne sont pas interprétées comme du code. Au moins un cas
 * doit exister pour chaque règle avant qu'un jeu puisse être publié.
 *
 * Les schémas sont stricts et n'exposent ni `id`, ni dates de persistance,
 * ni état du jeu parent. Le service et le dépôt imposent que les écritures
 * ne concernent que les règles d'un jeu encore en brouillon.
 *
 * Ressources DB représentées : `tax_rule_test_cases`, `tax_rules`.
 * Migrations d'origine : `0005_tax_reference`, `0010_guards_views`.
 */
import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { z } from 'zod';

import { TaxJsonObjectSchema } from '../rules/rules.dto';
import {
  EXPECTED_TAX_RESULT_KEYS,
  getExpectedTaxAmount,
} from './expected-tax-amount';

/** Requête de prévisualisation d'un scénario non encore enregistré. */
export const PreviewRuleTestCaseSchema = z
  .object({
    ruleId: z.uuid(),
    inputs: z
      .record(
        z.string().min(1).max(128),
        z.union([
          z.string().regex(/^-?\d+(?:\.\d+)?$/),
          z.number().finite(),
          z.string().regex(/^[A-Z]{2}$/),
        ]),
      )
      .superRefine((inputs, context) => {
        for (const [key, value] of Object.entries(inputs)) {
          if (key === 'country_code') {
            if (typeof value !== 'string' || !/^[A-Z]{2}$/.test(value)) {
              context.addIssue({
                code: 'custom',
                message:
                  'country_code doit être un code ISO alpha-2 majuscule.',
                path: [key],
              });
            }
          } else if (
            typeof value === 'string' &&
            !/^-?\d+(?:\.\d+)?$/.test(value)
          ) {
            context.addIssue({
              code: 'custom',
              message: `L'entrée ${key} doit être un nombre décimal.`,
              path: [key],
            });
          }
        }
      }),
  })
  .strict();

/** Corps validé pour le calcul des résultats attendus. */
export type PreviewRuleTestCaseDto = z.infer<typeof PreviewRuleTestCaseSchema>;

/** Identifiant de règle dont tous les scénarios doivent être exécutés. */
export const RunRuleTestCasesSchema = z.object({ ruleId: z.uuid() }).strict();

export type RunRuleTestCasesDto = z.infer<typeof RunRuleTestCasesSchema>;

/** Champs requis pour créer un scénario de test de règle. */
export const CreateRuleTestCaseSchema = z
  .object({
    ruleId: z.uuid(),
    name: z.string().trim().min(1).max(120),
    inputs: TaxJsonObjectSchema,
    expected: TaxJsonObjectSchema,
    isErrorTest: z.boolean().optional().default(false),
  })
  .strict()
  .superRefine((testCase, context) => {
    if (testCase.isErrorTest) {
      if (
        typeof testCase.expected.error !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,79}$/.test(testCase.expected.error)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['expected', 'error'],
          message: 'Un test d’erreur doit définir un code d’erreur attendu.',
        });
      }
    } else if (getExpectedTaxAmount(testCase.expected) === null) {
      context.addIssue({
        code: 'custom',
        path: ['expected', 'amount'],
        message:
          'Le résultat attendu doit contenir au moins un montant décimal reconnu.',
      });
    }
  });

/** Champs modifiables d'un scénario tant que le jeu est en brouillon. */
export const UpdateRuleTestCaseSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    inputs: TaxJsonObjectSchema.optional(),
    expected: TaxJsonObjectSchema.optional(),
    isErrorTest: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Au moins un champ doit être fourni.',
  })
  .superRefine((testCase, context) => {
    if (testCase.expected === undefined && testCase.isErrorTest === undefined) {
      return;
    }
    if (testCase.expected === undefined || testCase.isErrorTest === undefined) {
      context.addIssue({
        code: 'custom',
        message: 'expected et isErrorTest doivent être modifiés ensemble.',
      });
      return;
    }
    if (testCase.isErrorTest) {
      if (
        typeof testCase.expected.error !== 'string' ||
        !/^[A-Z][A-Z0-9_]{0,79}$/.test(testCase.expected.error)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['expected', 'error'],
          message: 'Un test d’erreur doit définir un code d’erreur attendu.',
        });
      }
    } else if (getExpectedTaxAmount(testCase.expected) === null) {
      context.addIssue({
        code: 'custom',
        path: ['expected', 'amount'],
        message:
          'Le résultat attendu doit contenir au moins un montant décimal reconnu.',
      });
    }
  });

/** Paramètres de liste des cas de test, incluant la pagination keyset. */
export const ListRuleTestCasesQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(200).optional().default(50),
    cursor: z.string().min(1).max(2048).optional(),
    ruleId: z.uuid().optional(),
    ruleSetId: z.uuid().optional(),
    q: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

/** Commande de création après validation runtime. */
export type CreateRuleTestCaseDto = z.infer<typeof CreateRuleTestCaseSchema>;
/** Patch validé d'un scénario existant. */
export type UpdateRuleTestCaseDto = z.infer<typeof UpdateRuleTestCaseSchema>;
/** Filtres de liste validés. */
export type ListRuleTestCasesQuery = z.infer<
  typeof ListRuleTestCasesQuerySchema
>;

/** Représentation HTTP d'un scénario de validation fiscale. */
export class RuleTestCaseResponse {
  @ApiProperty({
    format: 'uuid',
    description: 'Identifiant unique du scénario.',
  })
  id!: string;

  @ApiProperty({ format: 'uuid', description: 'Règle testée.' })
  ruleId!: string;

  @ApiProperty({ format: 'uuid', description: 'Jeu de règles propriétaire.' })
  ruleSetId!: string;

  @ApiProperty({ description: 'Nom unique parmi les scénarios de la règle.' })
  name!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Entrées métier fournies au moteur de test.',
  })
  inputs!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Résultats et invariants attendus du moteur.',
  })
  expected!: Record<string, unknown>;

  @ApiProperty({
    description:
      'Indique que le scénario doit produire le code d’erreur attendu.',
  })
  isErrorTest!: boolean;

  @ApiProperty({ format: 'date-time', description: 'Date de création UTC.' })
  createdAt!: string;
}

/** Résultat ponctuel du moteur pour un scénario de test enregistré. */
export class RunRuleTestCaseResponse {
  @ApiProperty({ format: 'uuid', description: 'Scénario exécuté.' })
  testCaseId!: string;

  @ApiProperty({ format: 'uuid', description: 'Règle évaluée.' })
  ruleId!: string;

  @ApiProperty({ format: 'uuid', description: 'Jeu contenant la règle.' })
  ruleSetId!: string;

  @ApiProperty({ description: 'Version de formule envoyée au moteur.' })
  ruleVersion!: number;

  @ApiProperty({ description: 'Nom du scénario exécuté.' })
  name!: string;

  @ApiProperty({ description: 'Indique qu’un code d’erreur est attendu.' })
  isErrorTest!: boolean;

  @ApiProperty({
    description:
      'Vrai si les montants calculé et attendu sont égaux après arrondi monétaire.',
  })
  passed!: boolean;

  @ApiPropertyOptional({
    type: String,
    description: 'Montant attendu; absent pour un scénario d’erreur.',
    nullable: true,
  })
  expectedAmount!: string | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Montant calculé; absent si le moteur a levé une erreur.',
    nullable: true,
  })
  actualAmount!: string | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Code d’erreur attendu pour un scénario négatif.',
    nullable: true,
  })
  expectedError!: string | null;

  @ApiPropertyOptional({
    type: String,
    description: 'Code d’erreur réellement renvoyé par le moteur.',
    nullable: true,
  })
  actualError!: string | null;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description:
      'Toutes les sorties déterministes du moteur, dans l’ordre défini par le type de formule.',
  })
  actualOutputs!: Record<string, string>;

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: { type: 'string' } },
    description:
      'Étapes émises par le moteur; chaque objet contient step, operation, description, formula, calculation et value.',
  })
  explanation!: Array<Record<string, string>>;
}

/** Résultat d'exécution de tous les scénarios d'une règle. */
export class RunRuleTestCasesResponse {
  @ApiProperty({ format: 'uuid' })
  ruleId!: string;

  @ApiProperty({ format: 'uuid' })
  ruleSetId!: string;

  @ApiProperty()
  ruleVersion!: number;

  @ApiProperty({ minimum: 1 })
  total!: number;

  @ApiProperty({ minimum: 0 })
  passed!: number;

  @ApiProperty({ type: [RunRuleTestCaseResponse] })
  results!: RunRuleTestCaseResponse[];
}

/** Corps HTTP de la commande d'exécution groupée. */
export class RunRuleTestCasesRequest {
  @ApiProperty({
    format: 'uuid',
    description: 'Identifiant de la règle dont les scénarios sont exécutés.',
  })
  ruleId!: string;
}

/** Corps HTTP strict de la prévisualisation sans formule fournie par le client. */
export class PreviewRuleTestCaseRequest {
  @ApiProperty({
    format: 'uuid',
    description: 'Identifiant de la règle brouillon.',
  })
  ruleId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { oneOf: [{ type: 'string' }, { type: 'number' }] },
    description:
      'Entrées décimales de formule; country_code accepte un code ISO alpha-2.',
  })
  inputs!: Record<string, string | number>;
}

/** Résultat moteur à enregistrer comme attendu d'un scénario. */
export class PreviewRuleTestCaseResponse {
  @ApiProperty({ format: 'uuid', description: 'Règle canonique évaluée.' })
  ruleId!: string;

  @ApiProperty({ description: 'Version du jeu de règles en brouillon.' })
  ruleVersion!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description:
      `Montants et métriques attendus calculés par tax-engine. ` +
      `Clés prises en charge : ${EXPECTED_TAX_RESULT_KEYS.join(', ')}.`,
  })
  expected!: Record<string, string>;

  @ApiProperty({
    type: 'array',
    items: { type: 'object', additionalProperties: { type: 'string' } },
    description:
      'Étapes émises par le moteur; chaque objet contient step, operation, description, formula, calculation et value.',
  })
  explanation!: Array<Record<string, string>>;
}

/** Enveloppe paginée des scénarios de test. */
export class ListRuleTestCasesResponseDto {
  @ApiProperty({ type: [RuleTestCaseResponse] })
  items!: RuleTestCaseResponse[];

  @ApiPropertyOptional({
    type: String,
    description: 'Curseur opaque de la page suivante, ou null en fin de liste.',
    nullable: true,
  })
  nextCursor!: string | null;
}

/** Corps HTTP de création d'un cas de test. */
export class CreateRuleTestCaseRequest extends OmitType(RuleTestCaseResponse, [
  'id',
  'ruleSetId',
  'createdAt',
  'isErrorTest',
] as const) {
  @ApiProperty({ format: 'uuid' })
  override ruleId!: string;

  @ApiProperty({ maxLength: 120 })
  override name!: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  override inputs!: Record<string, unknown>;

  @ApiProperty({ type: 'object', additionalProperties: true })
  override expected!: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Scénario qui vérifie un code d’erreur attendu.',
    default: false,
  })
  isErrorTest?: boolean;
}

/** Corps HTTP partiel de modification d'un cas de test. */
export class UpdateRuleTestCaseRequest extends PartialType(
  OmitType(RuleTestCaseResponse, [
    'id',
    'ruleId',
    'ruleSetId',
    'createdAt',
  ] as const),
) {}

/** Modèle OpenAPI des filtres de recherche des cas. */
export class ListRuleTestCasesQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  limit?: number;

  @ApiPropertyOptional({ description: 'Curseur opaque de la page précédente.' })
  cursor?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  ruleId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  ruleSetId?: string;

  @ApiPropertyOptional({
    maxLength: 120,
    description: 'Recherche dans le nom du scénario.',
  })
  q?: string;
}
