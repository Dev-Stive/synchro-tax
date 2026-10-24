/**
 * Rôle : Schémas Zod de `tax_rule_sets` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rule-sets/tax-rule-sets.repository.ts
 *
 * Ressources DB touchées : tax_rule_sets
 *
 * À implémenter :
 *   - export const CreateTaxRuleSetsSchema: z.ZodObject<...>
 *   - export const UpdateTaxRuleSetsSchema = CreateTaxRuleSetsSchema.partial()
 *   - export const ListTaxRuleSetsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxRuleSetsDto = z.infer<typeof CreateTaxRuleSetsSchema>
 *   - export type UpdateTaxRuleSetsDto = z.infer<typeof UpdateTaxRuleSetsSchema>
 *   - export type ListTaxRuleSetsQuery = z.infer<typeof ListTaxRuleSetsQuerySchema>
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

/** Schéma Zod pour la création d'un TaxRuleSets. */
export const CreateTaxRuleSetsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxRuleSetsSchema = CreateTaxRuleSetsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxRuleSetsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxRuleSetsDto = z.infer<typeof CreateTaxRuleSetsSchema>;
export type UpdateTaxRuleSetsDto = z.infer<typeof UpdateTaxRuleSetsSchema>;
export type ListTaxRuleSetsQuery = z.infer<typeof ListTaxRuleSetsQuerySchema>;
