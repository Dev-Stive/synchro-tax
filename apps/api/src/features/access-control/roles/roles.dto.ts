/**
 * Rôle : Schémas Zod de `roles` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/roles/roles.repository.ts
 *
 * Ressources DB touchées : roles
 *
 * À implémenter :
 *   - export const CreateRolesSchema: z.ZodObject<...>
 *   - export const UpdateRolesSchema = CreateRolesSchema.partial()
 *   - export const ListRolesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateRolesDto = z.infer<typeof CreateRolesSchema>
 *   - export type UpdateRolesDto = z.infer<typeof UpdateRolesSchema>
 *   - export type ListRolesQuery = z.infer<typeof ListRolesQuerySchema>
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

/** Schéma Zod pour la création d'un Roles. */
export const CreateRolesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateRolesSchema = CreateRolesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListRolesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateRolesDto = z.infer<typeof CreateRolesSchema>;
export type UpdateRolesDto = z.infer<typeof UpdateRolesSchema>;
export type ListRolesQuery = z.infer<typeof ListRolesQuerySchema>;
