/**
 * Rôle : Schémas Zod de `organization_identifiers` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-identifiers/organization-identifiers.repository.ts
 *
 * Ressources DB touchées : organization_identifiers
 *
 * À implémenter :
 *   - export const CreateOrganizationIdentifiersSchema: z.ZodObject<...>
 *   - export const UpdateOrganizationIdentifiersSchema = CreateOrganizationIdentifiersSchema.partial()
 *   - export const ListOrganizationIdentifiersQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateOrganizationIdentifiersDto = z.infer<typeof CreateOrganizationIdentifiersSchema>
 *   - export type UpdateOrganizationIdentifiersDto = z.infer<typeof UpdateOrganizationIdentifiersSchema>
 *   - export type ListOrganizationIdentifiersQuery = z.infer<typeof ListOrganizationIdentifiersQuerySchema>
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

/** Schéma Zod pour la création d'un OrganizationIdentifiers. */
export const CreateOrganizationIdentifiersSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateOrganizationIdentifiersSchema =
  CreateOrganizationIdentifiersSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListOrganizationIdentifiersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateOrganizationIdentifiersDto = z.infer<
  typeof CreateOrganizationIdentifiersSchema
>;
export type UpdateOrganizationIdentifiersDto = z.infer<
  typeof UpdateOrganizationIdentifiersSchema
>;
export type ListOrganizationIdentifiersQuery = z.infer<
  typeof ListOrganizationIdentifiersQuerySchema
>;
