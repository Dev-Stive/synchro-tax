/**
 * Rôle : Schémas Zod de `declaration_events` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-events/declaration-events.repository.ts
 *
 * Ressources DB touchées : declaration_events
 *
 * À implémenter :
 *   - export const CreateDeclarationEventsSchema: z.ZodObject<...>
 *   - export const UpdateDeclarationEventsSchema = CreateDeclarationEventsSchema.partial()
 *   - export const ListDeclarationEventsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDeclarationEventsDto = z.infer<typeof CreateDeclarationEventsSchema>
 *   - export type UpdateDeclarationEventsDto = z.infer<typeof UpdateDeclarationEventsSchema>
 *   - export type ListDeclarationEventsQuery = z.infer<typeof ListDeclarationEventsQuerySchema>
 *
 * À respecter :
 *   - Ne jamais autoriser l'écriture directe de id/organization_id/row_version.
 *   - Types PostgreSQL → Zod : NUMERIC → z.string().regex(/^-?\d+(\.\d+)?$/), timestamptz → z.string().datetime(), daterange → { from: z.string(), to: z.string() }.
 *   - Exporter aussi les types Row depuis le Repository pour cohérence.
 *   - Les champs calculés (created_at, updated_at) sont retirés du Create/Update.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { z } from 'zod';

/** Schéma Zod pour la création d'un DeclarationEvents. */
export const CreateDeclarationEventsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDeclarationEventsSchema =
  CreateDeclarationEventsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDeclarationEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDeclarationEventsDto = z.infer<
  typeof CreateDeclarationEventsSchema
>;
export type UpdateDeclarationEventsDto = z.infer<
  typeof UpdateDeclarationEventsSchema
>;
export type ListDeclarationEventsQuery = z.infer<
  typeof ListDeclarationEventsQuerySchema
>;
