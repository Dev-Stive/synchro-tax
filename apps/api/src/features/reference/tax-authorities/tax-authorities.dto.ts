/**
 * Rôle : Schémas Zod de `tax_authorities` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/tax-authorities/tax-authorities.repository.ts
 *
 * Ressources DB touchées : tax_authorities
 *
 * À implémenter :
 *   - export const CreateTaxAuthoritiesSchema: z.ZodObject<...>
 *   - export const UpdateTaxAuthoritiesSchema = CreateTaxAuthoritiesSchema.partial()
 *   - export const ListTaxAuthoritiesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateTaxAuthoritiesDto = z.infer<typeof CreateTaxAuthoritiesSchema>
 *   - export type UpdateTaxAuthoritiesDto = z.infer<typeof UpdateTaxAuthoritiesSchema>
 *   - export type ListTaxAuthoritiesQuery = z.infer<typeof ListTaxAuthoritiesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un TaxAuthorities. */
export const CreateTaxAuthoritiesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateTaxAuthoritiesSchema = CreateTaxAuthoritiesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListTaxAuthoritiesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateTaxAuthoritiesDto = z.infer<
  typeof CreateTaxAuthoritiesSchema
>;
export type UpdateTaxAuthoritiesDto = z.infer<
  typeof UpdateTaxAuthoritiesSchema
>;
export type ListTaxAuthoritiesQuery = z.infer<
  typeof ListTaxAuthoritiesQuerySchema
>;
