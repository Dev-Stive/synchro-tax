/**
 * Rôle : Schémas Zod de `role_permissions` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/role-permissions/role-permissions.repository.ts
 *
 * Ressources DB touchées : role_permissions
 *
 * À implémenter :
 *   - export const CreateRolePermissionsSchema: z.ZodObject<...>
 *   - export const UpdateRolePermissionsSchema = CreateRolePermissionsSchema.partial()
 *   - export const ListRolePermissionsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateRolePermissionsDto = z.infer<typeof CreateRolePermissionsSchema>
 *   - export type UpdateRolePermissionsDto = z.infer<typeof UpdateRolePermissionsSchema>
 *   - export type ListRolePermissionsQuery = z.infer<typeof ListRolePermissionsQuerySchema>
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

/** Schéma Zod pour la création d'un RolePermissions. */
export const CreateRolePermissionsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateRolePermissionsSchema =
  CreateRolePermissionsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListRolePermissionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateRolePermissionsDto = z.infer<
  typeof CreateRolePermissionsSchema
>;
export type UpdateRolePermissionsDto = z.infer<
  typeof UpdateRolePermissionsSchema
>;
export type ListRolePermissionsQuery = z.infer<
  typeof ListRolePermissionsQuerySchema
>;
