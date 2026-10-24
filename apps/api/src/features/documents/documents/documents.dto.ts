/**
 * Rôle : Schémas Zod de `documents` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/documents/documents/documents.repository.ts
 *
 * Ressources DB touchées : documents
 *
 * À implémenter :
 *   - export const CreateDocumentsSchema: z.ZodObject<...>
 *   - export const UpdateDocumentsSchema = CreateDocumentsSchema.partial()
 *   - export const ListDocumentsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDocumentsDto = z.infer<typeof CreateDocumentsSchema>
 *   - export type UpdateDocumentsDto = z.infer<typeof UpdateDocumentsSchema>
 *   - export type ListDocumentsQuery = z.infer<typeof ListDocumentsQuerySchema>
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

/** Schéma Zod pour la création d'un Documents. */
export const CreateDocumentsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDocumentsSchema = CreateDocumentsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDocumentsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDocumentsDto = z.infer<typeof CreateDocumentsSchema>;
export type UpdateDocumentsDto = z.infer<typeof UpdateDocumentsSchema>;
export type ListDocumentsQuery = z.infer<typeof ListDocumentsQuerySchema>;
