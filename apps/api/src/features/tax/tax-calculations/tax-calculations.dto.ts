/**
 * Rôle : Schémas Zod de `tax_calculations` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-calculations/tax-calculations.repository.ts
 *
 * Ressources DB touchées : tax_calculations
 *
 * À implémenter :
 *   - export const CreateTaxCalculationsSchema: z.ZodObject<...>
 *   - export const UpdateTaxCalculationsSchema = CreateTaxCalculationsSchema.partial()
 *   - export const ListTaxCalculationsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxCalculationsDto = z.infer<typeof CreateTaxCalculationsSchema>
 *   - export type UpdateTaxCalculationsDto = z.infer<typeof UpdateTaxCalculationsSchema>
 *   - export type ListTaxCalculationsQuery = z.infer<typeof ListTaxCalculationsQuerySchema>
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

/** Schéma Zod pour la création d'un TaxCalculations. */
export const CreateTaxCalculationsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxCalculationsSchema =
  CreateTaxCalculationsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxCalculationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxCalculationsDto = z.infer<
  typeof CreateTaxCalculationsSchema
>;
export type UpdateTaxCalculationsDto = z.infer<
  typeof UpdateTaxCalculationsSchema
>;
export type ListTaxCalculationsQuery = z.infer<
  typeof ListTaxCalculationsQuerySchema
>;
