/**
 * Rôle : Schémas Zod de `organization_obligations` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-obligations/organization-obligations.repository.ts
 *
 * Ressources DB touchées : organization_obligations
 *
 * À implémenter :
 *   - export const CreateOrganizationObligationsSchema: z.ZodObject<...>
 *   - export const UpdateOrganizationObligationsSchema = CreateOrganizationObligationsSchema.partial()
 *   - export const ListOrganizationObligationsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateOrganizationObligationsDto = z.infer<typeof CreateOrganizationObligationsSchema>
 *   - export type UpdateOrganizationObligationsDto = z.infer<typeof UpdateOrganizationObligationsSchema>
 *   - export type ListOrganizationObligationsQuery = z.infer<typeof ListOrganizationObligationsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un OrganizationObligations. */
export const CreateOrganizationObligationsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateOrganizationObligationsSchema =
  CreateOrganizationObligationsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListOrganizationObligationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateOrganizationObligationsDto = z.infer<
  typeof CreateOrganizationObligationsSchema
>;
export type UpdateOrganizationObligationsDto = z.infer<
  typeof UpdateOrganizationObligationsSchema
>;
export type ListOrganizationObligationsQuery = z.infer<
  typeof ListOrganizationObligationsQuerySchema
>;
