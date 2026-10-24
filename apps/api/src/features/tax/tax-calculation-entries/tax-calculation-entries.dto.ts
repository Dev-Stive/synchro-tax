/**
 * Rôle : Schémas Zod de `tax_calculation_entries` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-calculation-entries/tax-calculation-entries.repository.ts
 *
 * Ressources DB touchées : tax_calculation_entries
 *
 * À implémenter :
 *   - export const CreateTaxCalculationEntriesSchema: z.ZodObject<...>
 *   - export const UpdateTaxCalculationEntriesSchema = CreateTaxCalculationEntriesSchema.partial()
 *   - export const ListTaxCalculationEntriesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxCalculationEntriesDto = z.infer<typeof CreateTaxCalculationEntriesSchema>
 *   - export type UpdateTaxCalculationEntriesDto = z.infer<typeof UpdateTaxCalculationEntriesSchema>
 *   - export type ListTaxCalculationEntriesQuery = z.infer<typeof ListTaxCalculationEntriesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un TaxCalculationEntries. */
export const CreateTaxCalculationEntriesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxCalculationEntriesSchema =
  CreateTaxCalculationEntriesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxCalculationEntriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxCalculationEntriesDto = z.infer<
  typeof CreateTaxCalculationEntriesSchema
>;
export type UpdateTaxCalculationEntriesDto = z.infer<
  typeof UpdateTaxCalculationEntriesSchema
>;
export type ListTaxCalculationEntriesQuery = z.infer<
  typeof ListTaxCalculationEntriesQuerySchema
>;
