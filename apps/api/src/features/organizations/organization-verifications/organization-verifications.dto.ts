/**
 * Rôle : Schémas Zod de `organization_verifications` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-verifications/organization-verifications.repository.ts
 *
 * Ressources DB touchées : organization_verifications
 *
 * À implémenter :
 *   - export const CreateOrganizationVerificationsSchema: z.ZodObject<...>
 *   - export const UpdateOrganizationVerificationsSchema = CreateOrganizationVerificationsSchema.partial()
 *   - export const ListOrganizationVerificationsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateOrganizationVerificationsDto = z.infer<typeof CreateOrganizationVerificationsSchema>
 *   - export type UpdateOrganizationVerificationsDto = z.infer<typeof UpdateOrganizationVerificationsSchema>
 *   - export type ListOrganizationVerificationsQuery = z.infer<typeof ListOrganizationVerificationsQuerySchema>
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

/** Schéma Zod pour la création d'un OrganizationVerifications. */
export const CreateOrganizationVerificationsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateOrganizationVerificationsSchema =
  CreateOrganizationVerificationsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListOrganizationVerificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateOrganizationVerificationsDto = z.infer<
  typeof CreateOrganizationVerificationsSchema
>;
export type UpdateOrganizationVerificationsDto = z.infer<
  typeof UpdateOrganizationVerificationsSchema
>;
export type ListOrganizationVerificationsQuery = z.infer<
  typeof ListOrganizationVerificationsQuerySchema
>;
