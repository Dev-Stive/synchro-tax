/**
 * Rôle : Schémas Zod de `import_batches` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/import-batches/import-batches.repository.ts
 *
 * Ressources DB touchées : import_batches
 *
 * À implémenter :
 *   - export const CreateImportBatchesSchema: z.ZodObject<...>
 *   - export const UpdateImportBatchesSchema = CreateImportBatchesSchema.partial()
 *   - export const ListImportBatchesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateImportBatchesDto = z.infer<typeof CreateImportBatchesSchema>
 *   - export type UpdateImportBatchesDto = z.infer<typeof UpdateImportBatchesSchema>
 *   - export type ListImportBatchesQuery = z.infer<typeof ListImportBatchesQuerySchema>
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

/** Schéma Zod pour la création d'un ImportBatches. */
export const CreateImportBatchesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateImportBatchesSchema = CreateImportBatchesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListImportBatchesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateImportBatchesDto = z.infer<typeof CreateImportBatchesSchema>;
export type UpdateImportBatchesDto = z.infer<typeof UpdateImportBatchesSchema>;
export type ListImportBatchesQuery = z.infer<
  typeof ListImportBatchesQuerySchema
>;
