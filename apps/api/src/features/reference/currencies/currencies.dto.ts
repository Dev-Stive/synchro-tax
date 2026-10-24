/**
 * Rôle : Schémas Zod de `currencies` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/currencies/currencies.repository.ts
 *
 * Ressources DB touchées : currencies
 *
 * À implémenter :
 *   - export const CreateCurrenciesSchema: z.ZodObject<...>
 *   - export const UpdateCurrenciesSchema = CreateCurrenciesSchema.partial()
 *   - export const ListCurrenciesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateCurrenciesDto = z.infer<typeof CreateCurrenciesSchema>
 *   - export type UpdateCurrenciesDto = z.infer<typeof UpdateCurrenciesSchema>
 *   - export type ListCurrenciesQuery = z.infer<typeof ListCurrenciesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un Currencies. */
export const CreateCurrenciesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateCurrenciesSchema = CreateCurrenciesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListCurrenciesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateCurrenciesDto = z.infer<typeof CreateCurrenciesSchema>;
export type UpdateCurrenciesDto = z.infer<typeof UpdateCurrenciesSchema>;
export type ListCurrenciesQuery = z.infer<typeof ListCurrenciesQuerySchema>;
