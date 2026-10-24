/**
 * Rôle : Schémas Zod de `declaration_review_flags` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-review-flags/declaration-review-flags.repository.ts
 *
 * Ressources DB touchées : declaration_review_flags
 *
 * À implémenter :
 *   - export const CreateDeclarationReviewFlagsSchema: z.ZodObject<...>
 *   - export const UpdateDeclarationReviewFlagsSchema = CreateDeclarationReviewFlagsSchema.partial()
 *   - export const ListDeclarationReviewFlagsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDeclarationReviewFlagsDto = z.infer<typeof CreateDeclarationReviewFlagsSchema>
 *   - export type UpdateDeclarationReviewFlagsDto = z.infer<typeof UpdateDeclarationReviewFlagsSchema>
 *   - export type ListDeclarationReviewFlagsQuery = z.infer<typeof ListDeclarationReviewFlagsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0016_declarations_advanced
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un DeclarationReviewFlags. */
export const CreateDeclarationReviewFlagsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDeclarationReviewFlagsSchema =
  CreateDeclarationReviewFlagsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDeclarationReviewFlagsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDeclarationReviewFlagsDto = z.infer<
  typeof CreateDeclarationReviewFlagsSchema
>;
export type UpdateDeclarationReviewFlagsDto = z.infer<
  typeof UpdateDeclarationReviewFlagsSchema
>;
export type ListDeclarationReviewFlagsQuery = z.infer<
  typeof ListDeclarationReviewFlagsQuerySchema
>;
