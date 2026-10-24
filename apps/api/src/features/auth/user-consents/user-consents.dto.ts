/**
 * Rôle : Schémas Zod de `user_consents` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/user-consents/user-consents.repository.ts
 *
 * Ressources DB touchées : user_consents
 *
 * À implémenter :
 *   - export const CreateUserConsentsSchema: z.ZodObject<...>
 *   - export const UpdateUserConsentsSchema = CreateUserConsentsSchema.partial()
 *   - export const ListUserConsentsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateUserConsentsDto = z.infer<typeof CreateUserConsentsSchema>
 *   - export type UpdateUserConsentsDto = z.infer<typeof UpdateUserConsentsSchema>
 *   - export type ListUserConsentsQuery = z.infer<typeof ListUserConsentsQuerySchema>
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

/** Schéma Zod pour la création d'un UserConsents. */
export const CreateUserConsentsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateUserConsentsSchema = CreateUserConsentsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListUserConsentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateUserConsentsDto = z.infer<typeof CreateUserConsentsSchema>;
export type UpdateUserConsentsDto = z.infer<typeof UpdateUserConsentsSchema>;
export type ListUserConsentsQuery = z.infer<typeof ListUserConsentsQuerySchema>;
