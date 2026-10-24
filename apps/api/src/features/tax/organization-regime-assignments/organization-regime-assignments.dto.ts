/**
 * Rôle : Schémas Zod de `organization_regime_assignments` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/organization-regime-assignments/organization-regime-assignments.repository.ts
 *
 * Ressources DB touchées : organization_regime_assignments
 *
 * À implémenter :
 *   - export const CreateOrganizationRegimeAssignmentsSchema: z.ZodObject<...>
 *   - export const UpdateOrganizationRegimeAssignmentsSchema = CreateOrganizationRegimeAssignmentsSchema.partial()
 *   - export const ListOrganizationRegimeAssignmentsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateOrganizationRegimeAssignmentsDto = z.infer<typeof CreateOrganizationRegimeAssignmentsSchema>
 *   - export type UpdateOrganizationRegimeAssignmentsDto = z.infer<typeof UpdateOrganizationRegimeAssignmentsSchema>
 *   - export type ListOrganizationRegimeAssignmentsQuery = z.infer<typeof ListOrganizationRegimeAssignmentsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un OrganizationRegimeAssignments. */
export const CreateOrganizationRegimeAssignmentsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateOrganizationRegimeAssignmentsSchema =
  CreateOrganizationRegimeAssignmentsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListOrganizationRegimeAssignmentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateOrganizationRegimeAssignmentsDto = z.infer<
  typeof CreateOrganizationRegimeAssignmentsSchema
>;
export type UpdateOrganizationRegimeAssignmentsDto = z.infer<
  typeof UpdateOrganizationRegimeAssignmentsSchema
>;
export type ListOrganizationRegimeAssignmentsQuery = z.infer<
  typeof ListOrganizationRegimeAssignmentsQuerySchema
>;
