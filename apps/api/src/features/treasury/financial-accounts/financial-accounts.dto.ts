/**
 * Rôle : Schémas Zod de `financial_accounts` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/financial-accounts/financial-accounts.repository.ts
 *
 * Ressources DB touchées : financial_accounts
 *
 * À implémenter :
 *   - export const CreateFinancialAccountsSchema: z.ZodObject<...>
 *   - export const UpdateFinancialAccountsSchema = CreateFinancialAccountsSchema.partial()
 *   - export const ListFinancialAccountsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateFinancialAccountsDto = z.infer<typeof CreateFinancialAccountsSchema>
 *   - export type UpdateFinancialAccountsDto = z.infer<typeof UpdateFinancialAccountsSchema>
 *   - export type ListFinancialAccountsQuery = z.infer<typeof ListFinancialAccountsQuerySchema>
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

/** Schéma Zod pour la création d'un FinancialAccounts. */
export const CreateFinancialAccountsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateFinancialAccountsSchema =
  CreateFinancialAccountsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListFinancialAccountsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateFinancialAccountsDto = z.infer<
  typeof CreateFinancialAccountsSchema
>;
export type UpdateFinancialAccountsDto = z.infer<
  typeof UpdateFinancialAccountsSchema
>;
export type ListFinancialAccountsQuery = z.infer<
  typeof ListFinancialAccountsQuerySchema
>;
