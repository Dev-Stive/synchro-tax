/**
 * Rôle : Schémas Zod de `tax_centres` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/tax-centres/tax-centres.repository.ts
 *
 * Ressources DB touchées : tax_centres
 *
 * À implémenter :
 *   - export const CreateTaxCentresSchema: z.ZodObject<...>
 *   - export const UpdateTaxCentresSchema = CreateTaxCentresSchema.partial()
 *   - export const ListTaxCentresQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxCentresDto = z.infer<typeof CreateTaxCentresSchema>
 *   - export type UpdateTaxCentresDto = z.infer<typeof UpdateTaxCentresSchema>
 *   - export type ListTaxCentresQuery = z.infer<typeof ListTaxCentresQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un TaxCentres. */
export const CreateTaxCentresSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxCentresSchema = CreateTaxCentresSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxCentresQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxCentresDto = z.infer<typeof CreateTaxCentresSchema>;
export type UpdateTaxCentresDto = z.infer<typeof UpdateTaxCentresSchema>;
export type ListTaxCentresQuery = z.infer<typeof ListTaxCentresQuerySchema>;
