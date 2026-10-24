/**
 * Rôle : Schémas Zod de `ledger_accounts` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/ledger-accounts/ledger-accounts.repository.ts
 *
 * Ressources DB touchées : ledger_accounts
 *
 * À implémenter :
 *   - export const CreateLedgerAccountsSchema: z.ZodObject<...>
 *   - export const UpdateLedgerAccountsSchema = CreateLedgerAccountsSchema.partial()
 *   - export const ListLedgerAccountsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateLedgerAccountsDto = z.infer<typeof CreateLedgerAccountsSchema>
 *   - export type UpdateLedgerAccountsDto = z.infer<typeof UpdateLedgerAccountsSchema>
 *   - export type ListLedgerAccountsQuery = z.infer<typeof ListLedgerAccountsQuerySchema>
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

/** Schéma Zod pour la création d'un LedgerAccounts. */
export const CreateLedgerAccountsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateLedgerAccountsSchema = CreateLedgerAccountsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListLedgerAccountsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateLedgerAccountsDto = z.infer<
  typeof CreateLedgerAccountsSchema
>;
export type UpdateLedgerAccountsDto = z.infer<
  typeof UpdateLedgerAccountsSchema
>;
export type ListLedgerAccountsQuery = z.infer<
  typeof ListLedgerAccountsQuerySchema
>;
