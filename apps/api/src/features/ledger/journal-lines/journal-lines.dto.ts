/**
 * Rôle : Schémas Zod de `journal_lines` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journal-lines/journal-lines.repository.ts
 *
 * Ressources DB touchées : journal_lines
 *
 * À implémenter :
 *   - export const CreateJournalLinesSchema: z.ZodObject<...>
 *   - export const UpdateJournalLinesSchema = CreateJournalLinesSchema.partial()
 *   - export const ListJournalLinesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateJournalLinesDto = z.infer<typeof CreateJournalLinesSchema>
 *   - export type UpdateJournalLinesDto = z.infer<typeof UpdateJournalLinesSchema>
 *   - export type ListJournalLinesQuery = z.infer<typeof ListJournalLinesQuerySchema>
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

/** Schéma Zod pour la création d'un JournalLines. */
export const CreateJournalLinesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateJournalLinesSchema = CreateJournalLinesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListJournalLinesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateJournalLinesDto = z.infer<typeof CreateJournalLinesSchema>;
export type UpdateJournalLinesDto = z.infer<typeof UpdateJournalLinesSchema>;
export type ListJournalLinesQuery = z.infer<typeof ListJournalLinesQuerySchema>;
