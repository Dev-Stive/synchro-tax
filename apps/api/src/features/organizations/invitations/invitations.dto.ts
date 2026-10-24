/**
 * Rôle : Schémas Zod de `invitations` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/invitations/invitations.repository.ts
 *
 * Ressources DB touchées : invitations
 *
 * À implémenter :
 *   - export const CreateInvitationsSchema: z.ZodObject<...>
 *   - export const UpdateInvitationsSchema = CreateInvitationsSchema.partial()
 *   - export const ListInvitationsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateInvitationsDto = z.infer<typeof CreateInvitationsSchema>
 *   - export type UpdateInvitationsDto = z.infer<typeof UpdateInvitationsSchema>
 *   - export type ListInvitationsQuery = z.infer<typeof ListInvitationsQuerySchema>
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

/** Schéma Zod pour la création d'un Invitations. */
export const CreateInvitationsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateInvitationsSchema = CreateInvitationsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListInvitationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateInvitationsDto = z.infer<typeof CreateInvitationsSchema>;
export type UpdateInvitationsDto = z.infer<typeof UpdateInvitationsSchema>;
export type ListInvitationsQuery = z.infer<typeof ListInvitationsQuerySchema>;
