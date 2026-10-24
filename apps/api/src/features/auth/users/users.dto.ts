/**
 * Rôle : Schémas Zod de `users` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/users/users.repository.ts
 *
 * Ressources DB touchées : users
 *
 * À implémenter :
 *   - export const CreateUsersSchema: z.ZodObject<...>
 *   - export const UpdateUsersSchema = CreateUsersSchema.partial()
 *   - export const ListUsersQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateUsersDto = z.infer<typeof CreateUsersSchema>
 *   - export type UpdateUsersDto = z.infer<typeof UpdateUsersSchema>
 *   - export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0002_identity
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un Users. */
export const CreateUsersSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateUsersSchema = CreateUsersSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListUsersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateUsersDto = z.infer<typeof CreateUsersSchema>;
export type UpdateUsersDto = z.infer<typeof UpdateUsersSchema>;
export type ListUsersQuery = z.infer<typeof ListUsersQuerySchema>;
