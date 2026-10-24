/**
 * Rôle : Schémas Zod de `countries` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/countries/countries.repository.ts
 *
 * Ressources DB touchées : countries
 *
 * À implémenter :
 *   - export const CreateCountriesSchema: z.ZodObject<...>
 *   - export const UpdateCountriesSchema = CreateCountriesSchema.partial()
 *   - export const ListCountriesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateCountriesDto = z.infer<typeof CreateCountriesSchema>
 *   - export type UpdateCountriesDto = z.infer<typeof UpdateCountriesSchema>
 *   - export type ListCountriesQuery = z.infer<typeof ListCountriesQuerySchema>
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

/** Schéma Zod pour la création d'un Countries. */
export const CreateCountriesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateCountriesSchema = CreateCountriesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListCountriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateCountriesDto = z.infer<typeof CreateCountriesSchema>;
export type UpdateCountriesDto = z.infer<typeof UpdateCountriesSchema>;
export type ListCountriesQuery = z.infer<typeof ListCountriesQuerySchema>;
