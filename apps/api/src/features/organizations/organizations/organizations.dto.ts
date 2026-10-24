/**
 * Rôle : Schémas Zod de `organizations` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organizations/organizations.repository.ts
 *
 * Ressources DB touchées : organizations
 *
 * À implémenter :
 *   - export const CreateOrganizationsSchema: z.ZodObject<...>
 *   - export const UpdateOrganizationsSchema = CreateOrganizationsSchema.partial()
 *   - export const ListOrganizationsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateOrganizationsDto = z.infer<typeof CreateOrganizationsSchema>
 *   - export type UpdateOrganizationsDto = z.infer<typeof UpdateOrganizationsSchema>
 *   - export type ListOrganizationsQuery = z.infer<typeof ListOrganizationsQuerySchema>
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

/** Schéma Zod pour la création d'un Organizations. */
export const CreateOrganizationsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateOrganizationsSchema = CreateOrganizationsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListOrganizationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateOrganizationsDto = z.infer<typeof CreateOrganizationsSchema>;
export type UpdateOrganizationsDto = z.infer<typeof UpdateOrganizationsSchema>;
export type ListOrganizationsQuery = z.infer<
  typeof ListOrganizationsQuerySchema
>;
