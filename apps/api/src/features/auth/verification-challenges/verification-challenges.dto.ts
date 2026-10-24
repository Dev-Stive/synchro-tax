/**
 * Rôle : Schémas Zod de `verification_challenges` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/verification-challenges/verification-challenges.repository.ts
 *
 * Ressources DB touchées : verification_challenges
 *
 * À implémenter :
 *   - export const CreateVerificationChallengesSchema: z.ZodObject<...>
 *   - export const UpdateVerificationChallengesSchema = CreateVerificationChallengesSchema.partial()
 *   - export const ListVerificationChallengesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateVerificationChallengesDto = z.infer<typeof CreateVerificationChallengesSchema>
 *   - export type UpdateVerificationChallengesDto = z.infer<typeof UpdateVerificationChallengesSchema>
 *   - export type ListVerificationChallengesQuery = z.infer<typeof ListVerificationChallengesQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0002_identity
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un VerificationChallenges. */
export const CreateVerificationChallengesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateVerificationChallengesSchema =
  CreateVerificationChallengesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListVerificationChallengesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateVerificationChallengesDto = z.infer<
  typeof CreateVerificationChallengesSchema
>;
export type UpdateVerificationChallengesDto = z.infer<
  typeof UpdateVerificationChallengesSchema
>;
export type ListVerificationChallengesQuery = z.infer<
  typeof ListVerificationChallengesQuerySchema
>;
