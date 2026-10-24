/**
 * Rôle : Schémas Zod de `locales` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/locales/locales.repository.ts
 *
 * Ressources DB touchées : locales
 *
 * À implémenter :
 *   - export const CreateLocalesSchema: z.ZodObject<...>
 *   - export const UpdateLocalesSchema = CreateLocalesSchema.partial()
 *   - export const ListLocalesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateLocalesDto = z.infer<typeof CreateLocalesSchema>
 *   - export type UpdateLocalesDto = z.infer<typeof UpdateLocalesSchema>
 *   - export type ListLocalesQuery = z.infer<typeof ListLocalesQuerySchema>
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

/** Schéma Zod pour la création d'un Locales. */
export const CreateLocalesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateLocalesSchema = CreateLocalesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListLocalesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateLocalesDto = z.infer<typeof CreateLocalesSchema>;
export type UpdateLocalesDto = z.infer<typeof UpdateLocalesSchema>;
export type ListLocalesQuery = z.infer<typeof ListLocalesQuerySchema>;
