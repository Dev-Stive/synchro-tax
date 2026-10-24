/**
 * Rôle : Schémas Zod de `document_timestamps` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/document-timestamps/document-timestamps.repository.ts
 *
 * Ressources DB touchées : document_timestamps
 *
 * À implémenter :
 *   - export const CreateDocumentTimestampsSchema: z.ZodObject<...>
 *   - export const UpdateDocumentTimestampsSchema = CreateDocumentTimestampsSchema.partial()
 *   - export const ListDocumentTimestampsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDocumentTimestampsDto = z.infer<typeof CreateDocumentTimestampsSchema>
 *   - export type UpdateDocumentTimestampsDto = z.infer<typeof UpdateDocumentTimestampsSchema>
 *   - export type ListDocumentTimestampsQuery = z.infer<typeof ListDocumentTimestampsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0016_declarations_advanced
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un DocumentTimestamps. */
export const CreateDocumentTimestampsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDocumentTimestampsSchema =
  CreateDocumentTimestampsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDocumentTimestampsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDocumentTimestampsDto = z.infer<
  typeof CreateDocumentTimestampsSchema
>;
export type UpdateDocumentTimestampsDto = z.infer<
  typeof UpdateDocumentTimestampsSchema
>;
export type ListDocumentTimestampsQuery = z.infer<
  typeof ListDocumentTimestampsQuerySchema
>;
