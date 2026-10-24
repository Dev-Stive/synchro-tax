/**
 * Rôle : Schémas Zod de `business_parties` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/business-parties/business-parties.repository.ts
 *
 * Ressources DB touchées : business_parties
 *
 * À implémenter :
 *   - export const CreateBusinessPartiesSchema: z.ZodObject<...>
 *   - export const UpdateBusinessPartiesSchema = CreateBusinessPartiesSchema.partial()
 *   - export const ListBusinessPartiesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateBusinessPartiesDto = z.infer<typeof CreateBusinessPartiesSchema>
 *   - export type UpdateBusinessPartiesDto = z.infer<typeof UpdateBusinessPartiesSchema>
 *   - export type ListBusinessPartiesQuery = z.infer<typeof ListBusinessPartiesQuerySchema>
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

/** Schéma Zod pour la création d'un BusinessParties. */
export const CreateBusinessPartiesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateBusinessPartiesSchema =
  CreateBusinessPartiesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListBusinessPartiesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateBusinessPartiesDto = z.infer<
  typeof CreateBusinessPartiesSchema
>;
export type UpdateBusinessPartiesDto = z.infer<
  typeof UpdateBusinessPartiesSchema
>;
export type ListBusinessPartiesQuery = z.infer<
  typeof ListBusinessPartiesQuerySchema
>;
