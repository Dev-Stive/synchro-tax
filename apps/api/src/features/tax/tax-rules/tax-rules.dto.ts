/**
 * Rôle : Schémas Zod de `tax_rules` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rules/tax-rules.repository.ts
 *
 * Ressources DB touchées : tax_rules
 *
 * À implémenter :
 *   - export const CreateTaxRulesSchema: z.ZodObject<...>
 *   - export const UpdateTaxRulesSchema = CreateTaxRulesSchema.partial()
 *   - export const ListTaxRulesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxRulesDto = z.infer<typeof CreateTaxRulesSchema>
 *   - export type UpdateTaxRulesDto = z.infer<typeof UpdateTaxRulesSchema>
 *   - export type ListTaxRulesQuery = z.infer<typeof ListTaxRulesQuerySchema>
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

/** Schéma Zod pour la création d'un TaxRules. */
export const CreateTaxRulesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxRulesSchema = CreateTaxRulesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxRulesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxRulesDto = z.infer<typeof CreateTaxRulesSchema>;
export type UpdateTaxRulesDto = z.infer<typeof UpdateTaxRulesSchema>;
export type ListTaxRulesQuery = z.infer<typeof ListTaxRulesQuerySchema>;
