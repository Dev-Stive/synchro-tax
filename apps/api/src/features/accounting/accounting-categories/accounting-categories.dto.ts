/**
 * Rôle : Schémas Zod de `accounting_categories` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting-categories/accounting-categories.repository.ts
 *
 * Ressources DB touchées : accounting_categories
 *
 * À implémenter :
 *   - export const CreateAccountingCategoriesSchema: z.ZodObject<...>
 *   - export const UpdateAccountingCategoriesSchema = CreateAccountingCategoriesSchema.partial()
 *   - export const ListAccountingCategoriesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccountingCategoriesDto = z.infer<typeof CreateAccountingCategoriesSchema>
 *   - export type UpdateAccountingCategoriesDto = z.infer<typeof UpdateAccountingCategoriesSchema>
 *   - export type ListAccountingCategoriesQuery = z.infer<typeof ListAccountingCategoriesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0004_accounting
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un AccountingCategories. */
export const CreateAccountingCategoriesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccountingCategoriesSchema =
  CreateAccountingCategoriesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccountingCategoriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccountingCategoriesDto = z.infer<
  typeof CreateAccountingCategoriesSchema
>;
export type UpdateAccountingCategoriesDto = z.infer<
  typeof UpdateAccountingCategoriesSchema
>;
export type ListAccountingCategoriesQuery = z.infer<
  typeof ListAccountingCategoriesQuerySchema
>;
