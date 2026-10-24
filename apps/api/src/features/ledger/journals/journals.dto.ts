/**
 * Rôle : Schémas Zod de `journals` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/journals/journals.repository.ts
 *
 * Ressources DB touchées : journals
 *
 * À implémenter :
 *   - export const CreateJournalsSchema: z.ZodObject<...>
 *   - export const UpdateJournalsSchema = CreateJournalsSchema.partial()
 *   - export const ListJournalsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateJournalsDto = z.infer<typeof CreateJournalsSchema>
 *   - export type UpdateJournalsDto = z.infer<typeof UpdateJournalsSchema>
 *   - export type ListJournalsQuery = z.infer<typeof ListJournalsQuerySchema>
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

/** Schéma Zod pour la création d'un Journals. */
export const CreateJournalsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateJournalsSchema = CreateJournalsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListJournalsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateJournalsDto = z.infer<typeof CreateJournalsSchema>;
export type UpdateJournalsDto = z.infer<typeof UpdateJournalsSchema>;
export type ListJournalsQuery = z.infer<typeof ListJournalsQuerySchema>;
