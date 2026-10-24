/**
 * Rôle : Schémas Zod de `devices` : création, modification, liste, filtres. Les CHECK de la base restent la référence — le schéma refuse tôt les entrées invalides. Aligné sur l'OpenAPI généré.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/devices/devices.repository.ts
 *
 * Ressources DB touchées : devices
 *
 * À implémenter :
 *   - export const CreateDevicesSchema: z.ZodObject<...>
 *   - export const UpdateDevicesSchema = CreateDevicesSchema.partial()
 *   - export const ListDevicesQuerySchema: z.ZodObject<{ limit?, cursor?, ...filtres }>
 *   - export type CreateDevicesDto = z.infer<typeof CreateDevicesSchema>
 *   - export type UpdateDevicesDto = z.infer<typeof UpdateDevicesSchema>
 *   - export type ListDevicesQuery = z.infer<typeof ListDevicesQuerySchema>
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

/** Schéma Zod pour la création d'un Devices. */
export const CreateDevicesSchema = z.object({
  // TODO: déclarer les champs obligatoires/optionnels
});

export const UpdateDevicesSchema = CreateDevicesSchema.partial();

/** Schéma Zod pour la liste paginée. */
export const ListDevicesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  cursor: z.string().optional(),
});

export type CreateDevicesDto = z.infer<typeof CreateDevicesSchema>;
export type UpdateDevicesDto = z.infer<typeof UpdateDevicesSchema>;
export type ListDevicesQuery = z.infer<typeof ListDevicesQuerySchema>;
