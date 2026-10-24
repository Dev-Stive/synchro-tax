/**
 * Rôle : Schémas Zod de `mfa_factors` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/mfa-factors/mfa-factors.repository.ts
 *
 * Ressources DB touchées : mfa_factors
 *
 * À implémenter :
 *   - export const CreateMfaFactorsSchema: z.ZodObject<...>
 *   - export const UpdateMfaFactorsSchema = CreateMfaFactorsSchema.partial()
 *   - export const ListMfaFactorsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateMfaFactorsDto = z.infer<typeof CreateMfaFactorsSchema>
 *   - export type UpdateMfaFactorsDto = z.infer<typeof UpdateMfaFactorsSchema>
 *   - export type ListMfaFactorsQuery = z.infer<typeof ListMfaFactorsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0019_channels_security
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un MfaFactors. */
export const CreateMfaFactorsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateMfaFactorsSchema = CreateMfaFactorsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListMfaFactorsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateMfaFactorsDto = z.infer<typeof CreateMfaFactorsSchema>;
export type UpdateMfaFactorsDto = z.infer<typeof UpdateMfaFactorsSchema>;
export type ListMfaFactorsQuery = z.infer<typeof ListMfaFactorsQuerySchema>;
