/**
 * Rôle : Schémas Zod de `access_grants` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/access-grants/access-grants.repository.ts
 *
 * Ressources DB touchées : access_grants
 *
 * À implémenter :
 *   - export const CreateAccessGrantsSchema: z.ZodObject<...>
 *   - export const UpdateAccessGrantsSchema = CreateAccessGrantsSchema.partial()
 *   - export const ListAccessGrantsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccessGrantsDto = z.infer<typeof CreateAccessGrantsSchema>
 *   - export type UpdateAccessGrantsDto = z.infer<typeof UpdateAccessGrantsSchema>
 *   - export type ListAccessGrantsQuery = z.infer<typeof ListAccessGrantsQuerySchema>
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

/** Schéma Zod pour la création d'un AccessGrants. */
export const CreateAccessGrantsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccessGrantsSchema = CreateAccessGrantsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccessGrantsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccessGrantsDto = z.infer<typeof CreateAccessGrantsSchema>;
export type UpdateAccessGrantsDto = z.infer<typeof UpdateAccessGrantsSchema>;
export type ListAccessGrantsQuery = z.infer<typeof ListAccessGrantsQuerySchema>;
