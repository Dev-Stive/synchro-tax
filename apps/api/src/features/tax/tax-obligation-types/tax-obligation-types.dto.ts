/**
 * Rôle : Schémas Zod de `tax_obligation_types` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-obligation-types/tax-obligation-types.repository.ts
 *
 * Ressources DB touchées : tax_obligation_types
 *
 * À implémenter :
 *   - export const CreateTaxObligationTypesSchema: z.ZodObject<...>
 *   - export const UpdateTaxObligationTypesSchema = CreateTaxObligationTypesSchema.partial()
 *   - export const ListTaxObligationTypesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxObligationTypesDto = z.infer<typeof CreateTaxObligationTypesSchema>
 *   - export type UpdateTaxObligationTypesDto = z.infer<typeof UpdateTaxObligationTypesSchema>
 *   - export type ListTaxObligationTypesQuery = z.infer<typeof ListTaxObligationTypesQuerySchema>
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

/** Schéma Zod pour la création d'un TaxObligationTypes. */
export const CreateTaxObligationTypesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxObligationTypesSchema =
  CreateTaxObligationTypesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxObligationTypesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxObligationTypesDto = z.infer<
  typeof CreateTaxObligationTypesSchema
>;
export type UpdateTaxObligationTypesDto = z.infer<
  typeof UpdateTaxObligationTypesSchema
>;
export type ListTaxObligationTypesQuery = z.infer<
  typeof ListTaxObligationTypesQuerySchema
>;
