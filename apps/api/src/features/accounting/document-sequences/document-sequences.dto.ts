/**
 * Rôle : Schémas Zod de `document_sequences` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/document-sequences/document-sequences.repository.ts
 *
 * Ressources DB touchées : document_sequences
 *
 * À implémenter :
 *   - export const CreateDocumentSequencesSchema: z.ZodObject<...>
 *   - export const UpdateDocumentSequencesSchema = CreateDocumentSequencesSchema.partial()
 *   - export const ListDocumentSequencesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDocumentSequencesDto = z.infer<typeof CreateDocumentSequencesSchema>
 *   - export type UpdateDocumentSequencesDto = z.infer<typeof UpdateDocumentSequencesSchema>
 *   - export type ListDocumentSequencesQuery = z.infer<typeof ListDocumentSequencesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0001_foundation
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un DocumentSequences. */
export const CreateDocumentSequencesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDocumentSequencesSchema =
  CreateDocumentSequencesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDocumentSequencesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDocumentSequencesDto = z.infer<
  typeof CreateDocumentSequencesSchema
>;
export type UpdateDocumentSequencesDto = z.infer<
  typeof UpdateDocumentSequencesSchema
>;
export type ListDocumentSequencesQuery = z.infer<
  typeof ListDocumentSequencesQuerySchema
>;
