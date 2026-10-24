/**
 * Rôle : Schémas Zod de `import_rows` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/import-rows/import-rows.repository.ts
 *
 * Ressources DB touchées : import_rows
 *
 * À implémenter :
 *   - export const CreateImportRowsSchema: z.ZodObject<...>
 *   - export const UpdateImportRowsSchema = CreateImportRowsSchema.partial()
 *   - export const ListImportRowsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateImportRowsDto = z.infer<typeof CreateImportRowsSchema>
 *   - export type UpdateImportRowsDto = z.infer<typeof UpdateImportRowsSchema>
 *   - export type ListImportRowsQuery = z.infer<typeof ListImportRowsQuerySchema>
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

/** Schéma Zod pour la création d'un ImportRows. */
export const CreateImportRowsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateImportRowsSchema = CreateImportRowsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListImportRowsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateImportRowsDto = z.infer<typeof CreateImportRowsSchema>;
export type UpdateImportRowsDto = z.infer<typeof UpdateImportRowsSchema>;
export type ListImportRowsQuery = z.infer<typeof ListImportRowsQuerySchema>;
