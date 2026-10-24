/**
 * Rôle : Schémas Zod de `journal_entries` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journal-entries/journal-entries.repository.ts
 *
 * Ressources DB touchées : journal_entries
 *
 * À implémenter :
 *   - export const CreateJournalEntriesSchema: z.ZodObject<...>
 *   - export const UpdateJournalEntriesSchema = CreateJournalEntriesSchema.partial()
 *   - export const ListJournalEntriesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateJournalEntriesDto = z.infer<typeof CreateJournalEntriesSchema>
 *   - export type UpdateJournalEntriesDto = z.infer<typeof UpdateJournalEntriesSchema>
 *   - export type ListJournalEntriesQuery = z.infer<typeof ListJournalEntriesQuerySchema>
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

/** Schéma Zod pour la création d'un JournalEntries. */
export const CreateJournalEntriesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateJournalEntriesSchema = CreateJournalEntriesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListJournalEntriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateJournalEntriesDto = z.infer<
  typeof CreateJournalEntriesSchema
>;
export type UpdateJournalEntriesDto = z.infer<
  typeof UpdateJournalEntriesSchema
>;
export type ListJournalEntriesQuery = z.infer<
  typeof ListJournalEntriesQuerySchema
>;
