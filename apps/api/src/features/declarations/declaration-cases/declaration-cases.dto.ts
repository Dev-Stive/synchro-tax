/**
 * Rôle : Schémas Zod de `declaration_cases` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-cases/declaration-cases.repository.ts
 *
 * Ressources DB touchées : declaration_cases
 *
 * À implémenter :
 *   - export const CreateDeclarationCasesSchema: z.ZodObject<...>
 *   - export const UpdateDeclarationCasesSchema = CreateDeclarationCasesSchema.partial()
 *   - export const ListDeclarationCasesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDeclarationCasesDto = z.infer<typeof CreateDeclarationCasesSchema>
 *   - export type UpdateDeclarationCasesDto = z.infer<typeof UpdateDeclarationCasesSchema>
 *   - export type ListDeclarationCasesQuery = z.infer<typeof ListDeclarationCasesQuerySchema>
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

/** Schéma Zod pour la création d'un DeclarationCases. */
export const CreateDeclarationCasesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDeclarationCasesSchema =
  CreateDeclarationCasesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDeclarationCasesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDeclarationCasesDto = z.infer<
  typeof CreateDeclarationCasesSchema
>;
export type UpdateDeclarationCasesDto = z.infer<
  typeof UpdateDeclarationCasesSchema
>;
export type ListDeclarationCasesQuery = z.infer<
  typeof ListDeclarationCasesQuerySchema
>;
