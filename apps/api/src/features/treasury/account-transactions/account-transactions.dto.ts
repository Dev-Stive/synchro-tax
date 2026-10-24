/**
 * Rôle : Schémas Zod de `account_transactions` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/account-transactions/account-transactions.repository.ts
 *
 * Ressources DB touchées : account_transactions
 *
 * À implémenter :
 *   - export const CreateAccountTransactionsSchema: z.ZodObject<...>
 *   - export const UpdateAccountTransactionsSchema = CreateAccountTransactionsSchema.partial()
 *   - export const ListAccountTransactionsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccountTransactionsDto = z.infer<typeof CreateAccountTransactionsSchema>
 *   - export type UpdateAccountTransactionsDto = z.infer<typeof UpdateAccountTransactionsSchema>
 *   - export type ListAccountTransactionsQuery = z.infer<typeof ListAccountTransactionsQuerySchema>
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

/** Schéma Zod pour la création d'un AccountTransactions. */
export const CreateAccountTransactionsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccountTransactionsSchema =
  CreateAccountTransactionsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccountTransactionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccountTransactionsDto = z.infer<
  typeof CreateAccountTransactionsSchema
>;
export type UpdateAccountTransactionsDto = z.infer<
  typeof UpdateAccountTransactionsSchema
>;
export type ListAccountTransactionsQuery = z.infer<
  typeof ListAccountTransactionsQuerySchema
>;
