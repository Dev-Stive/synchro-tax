/**
 * Rôle : Schémas Zod de `catalog_items` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/catalog-items/catalog-items.repository.ts
 *
 * Ressources DB touchées : catalog_items
 *
 * À implémenter :
 *   - export const CreateCatalogItemsSchema: z.ZodObject<...>
 *   - export const UpdateCatalogItemsSchema = CreateCatalogItemsSchema.partial()
 *   - export const ListCatalogItemsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateCatalogItemsDto = z.infer<typeof CreateCatalogItemsSchema>
 *   - export type UpdateCatalogItemsDto = z.infer<typeof UpdateCatalogItemsSchema>
 *   - export type ListCatalogItemsQuery = z.infer<typeof ListCatalogItemsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un CatalogItems. */
export const CreateCatalogItemsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateCatalogItemsSchema = CreateCatalogItemsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListCatalogItemsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateCatalogItemsDto = z.infer<typeof CreateCatalogItemsSchema>;
export type UpdateCatalogItemsDto = z.infer<typeof UpdateCatalogItemsSchema>;
export type ListCatalogItemsQuery = z.infer<typeof ListCatalogItemsQuerySchema>;
