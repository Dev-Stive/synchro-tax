/**
 * Rôle : Schémas Zod de `accounting_category_accounts` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/accounting-category-accounts/accounting-category-accounts.repository.ts
 *
 * Ressources DB touchées : accounting_category_accounts
 *
 * À implémenter :
 *   - export const CreateAccountingCategoryAccountsSchema: z.ZodObject<...>
 *   - export const UpdateAccountingCategoryAccountsSchema = CreateAccountingCategoryAccountsSchema.partial()
 *   - export const ListAccountingCategoryAccountsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccountingCategoryAccountsDto = z.infer<typeof CreateAccountingCategoryAccountsSchema>
 *   - export type UpdateAccountingCategoryAccountsDto = z.infer<typeof UpdateAccountingCategoryAccountsSchema>
 *   - export type ListAccountingCategoryAccountsQuery = z.infer<typeof ListAccountingCategoryAccountsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un AccountingCategoryAccounts. */
export const CreateAccountingCategoryAccountsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccountingCategoryAccountsSchema =
  CreateAccountingCategoryAccountsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccountingCategoryAccountsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccountingCategoryAccountsDto = z.infer<
  typeof CreateAccountingCategoryAccountsSchema
>;
export type UpdateAccountingCategoryAccountsDto = z.infer<
  typeof UpdateAccountingCategoryAccountsSchema
>;
export type ListAccountingCategoryAccountsQuery = z.infer<
  typeof ListAccountingCategoryAccountsQuerySchema
>;
