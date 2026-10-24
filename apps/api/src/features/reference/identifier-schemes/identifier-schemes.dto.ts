/**
 * Rôle : Schémas Zod de `identifier_schemes` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/identifier-schemes/identifier-schemes.repository.ts
 *
 * Ressources DB touchées : identifier_schemes
 *
 * À implémenter :
 *   - export const CreateIdentifierSchemesSchema: z.ZodObject<...>
 *   - export const UpdateIdentifierSchemesSchema = CreateIdentifierSchemesSchema.partial()
 *   - export const ListIdentifierSchemesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateIdentifierSchemesDto = z.infer<typeof CreateIdentifierSchemesSchema>
 *   - export type UpdateIdentifierSchemesDto = z.infer<typeof UpdateIdentifierSchemesSchema>
 *   - export type ListIdentifierSchemesQuery = z.infer<typeof ListIdentifierSchemesQuerySchema>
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

/** Schéma Zod pour la création d'un IdentifierSchemes. */
export const CreateIdentifierSchemesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateIdentifierSchemesSchema =
  CreateIdentifierSchemesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListIdentifierSchemesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateIdentifierSchemesDto = z.infer<
  typeof CreateIdentifierSchemesSchema
>;
export type UpdateIdentifierSchemesDto = z.infer<
  typeof UpdateIdentifierSchemesSchema
>;
export type ListIdentifierSchemesQuery = z.infer<
  typeof ListIdentifierSchemesQuerySchema
>;
