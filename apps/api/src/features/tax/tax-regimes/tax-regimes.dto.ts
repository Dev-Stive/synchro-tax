/**
 * Rôle : Schémas Zod de `tax_regimes` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-regimes/tax-regimes.repository.ts
 *
 * Ressources DB touchées : tax_regimes
 *
 * À implémenter :
 *   - export const CreateTaxRegimesSchema: z.ZodObject<...>
 *   - export const UpdateTaxRegimesSchema = CreateTaxRegimesSchema.partial()
 *   - export const ListTaxRegimesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxRegimesDto = z.infer<typeof CreateTaxRegimesSchema>
 *   - export type UpdateTaxRegimesDto = z.infer<typeof UpdateTaxRegimesSchema>
 *   - export type ListTaxRegimesQuery = z.infer<typeof ListTaxRegimesQuerySchema>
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

/** Schéma Zod pour la création d'un TaxRegimes. */
export const CreateTaxRegimesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxRegimesSchema = CreateTaxRegimesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxRegimesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxRegimesDto = z.infer<typeof CreateTaxRegimesSchema>;
export type UpdateTaxRegimesDto = z.infer<typeof UpdateTaxRegimesSchema>;
export type ListTaxRegimesQuery = z.infer<typeof ListTaxRegimesQuerySchema>;
