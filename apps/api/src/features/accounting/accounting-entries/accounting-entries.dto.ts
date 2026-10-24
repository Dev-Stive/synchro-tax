/**
 * Rôle : Schémas Zod de `accounting_entries` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting-entries/accounting-entries.repository.ts
 *
 * Ressources DB touchées : accounting_entries
 *
 * À implémenter :
 *   - export const CreateAccountingEntriesSchema: z.ZodObject<...>
 *   - export const UpdateAccountingEntriesSchema = CreateAccountingEntriesSchema.partial()
 *   - export const ListAccountingEntriesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccountingEntriesDto = z.infer<typeof CreateAccountingEntriesSchema>
 *   - export type UpdateAccountingEntriesDto = z.infer<typeof UpdateAccountingEntriesSchema>
 *   - export type ListAccountingEntriesQuery = z.infer<typeof ListAccountingEntriesQuerySchema>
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

/** Schéma Zod pour la création d'un AccountingEntries. */
export const CreateAccountingEntriesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccountingEntriesSchema =
  CreateAccountingEntriesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccountingEntriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccountingEntriesDto = z.infer<
  typeof CreateAccountingEntriesSchema
>;
export type UpdateAccountingEntriesDto = z.infer<
  typeof UpdateAccountingEntriesSchema
>;
export type ListAccountingEntriesQuery = z.infer<
  typeof ListAccountingEntriesQuerySchema
>;
