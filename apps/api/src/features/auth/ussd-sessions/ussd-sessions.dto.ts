/**
 * Rôle : Schémas Zod de `ussd_sessions` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/ussd-sessions/ussd-sessions.repository.ts
 *
 * Ressources DB touchées : ussd_sessions
 *
 * À implémenter :
 *   - export const CreateUssdSessionsSchema: z.ZodObject<...>
 *   - export const UpdateUssdSessionsSchema = CreateUssdSessionsSchema.partial()
 *   - export const ListUssdSessionsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateUssdSessionsDto = z.infer<typeof CreateUssdSessionsSchema>
 *   - export type UpdateUssdSessionsDto = z.infer<typeof UpdateUssdSessionsSchema>
 *   - export type ListUssdSessionsQuery = z.infer<typeof ListUssdSessionsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0019_channels_security
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un UssdSessions. */
export const CreateUssdSessionsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateUssdSessionsSchema = CreateUssdSessionsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListUssdSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateUssdSessionsDto = z.infer<typeof CreateUssdSessionsSchema>;
export type UpdateUssdSessionsDto = z.infer<typeof UpdateUssdSessionsSchema>;
export type ListUssdSessionsQuery = z.infer<typeof ListUssdSessionsQuerySchema>;
