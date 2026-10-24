/**
 * Rôle : Schémas Zod de `accounting_periods` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/accounting-periods/accounting-periods.repository.ts
 *
 * Ressources DB touchées : accounting_periods
 *
 * À implémenter :
 *   - export const CreateAccountingPeriodsSchema: z.ZodObject<...>
 *   - export const UpdateAccountingPeriodsSchema = CreateAccountingPeriodsSchema.partial()
 *   - export const ListAccountingPeriodsQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateAccountingPeriodsDto = z.infer<typeof CreateAccountingPeriodsSchema>
 *   - export type UpdateAccountingPeriodsDto = z.infer<typeof UpdateAccountingPeriodsSchema>
 *   - export type ListAccountingPeriodsQuery = z.infer<typeof ListAccountingPeriodsQuerySchema>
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

/** Schéma Zod pour la création d'un AccountingPeriods. */
export const CreateAccountingPeriodsSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateAccountingPeriodsSchema =
  CreateAccountingPeriodsSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListAccountingPeriodsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateAccountingPeriodsDto = z.infer<
  typeof CreateAccountingPeriodsSchema
>;
export type UpdateAccountingPeriodsDto = z.infer<
  typeof UpdateAccountingPeriodsSchema
>;
export type ListAccountingPeriodsQuery = z.infer<
  typeof ListAccountingPeriodsQuerySchema
>;
