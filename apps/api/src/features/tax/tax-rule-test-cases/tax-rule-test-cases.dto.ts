/**
 * Rôle : Schémas Zod de `tax_rule_test_cases` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rule-test-cases/tax-rule-test-cases.repository.ts
 *
 * Ressources DB touchées : tax_rule_test_cases
 *
 * À implémenter :
 *   - export const CreateTaxRuleTestCasesSchema: z.ZodObject<...>
 *   - export const UpdateTaxRuleTestCasesSchema = CreateTaxRuleTestCasesSchema.partial()
 *   - export const ListTaxRuleTestCasesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxRuleTestCasesDto = z.infer<typeof CreateTaxRuleTestCasesSchema>
 *   - export type UpdateTaxRuleTestCasesDto = z.infer<typeof UpdateTaxRuleTestCasesSchema>
 *   - export type ListTaxRuleTestCasesQuery = z.infer<typeof ListTaxRuleTestCasesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un TaxRuleTestCases. */
export const CreateTaxRuleTestCasesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxRuleTestCasesSchema =
  CreateTaxRuleTestCasesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxRuleTestCasesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxRuleTestCasesDto = z.infer<
  typeof CreateTaxRuleTestCasesSchema
>;
export type UpdateTaxRuleTestCasesDto = z.infer<
  typeof UpdateTaxRuleTestCasesSchema
>;
export type ListTaxRuleTestCasesQuery = z.infer<
  typeof ListTaxRuleTestCasesQuerySchema
>;
