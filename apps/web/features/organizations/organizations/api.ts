/**
 * Rôle : Appels API pour `organizations` : liste, détail, création, modification, suppression.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : organizations
 *
 * À implémenter :
 *   - export async function listOrganizations()
 *   - export async function getOrganizations(id: string)
 *   - export async function updateOrganizations(id, dto)
 *   - export async function deleteOrganizations(id)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *   - `createOrganization` est déjà implémentée pour l'onboarding.
 *
 * Migrations d'origine : 0003_organizations_access
 */
// api — squelette de module TS.
// Voir le rôle ci-dessus pour les fonctions à implémenter.

import type { CreateOrganizationRequest, CreateOrganizationResponse } from '@workspace/contracts';

import { http } from '@/lib/api/client';

/** Crée l'organisation initiale de l'utilisateur connecté. */
export function createOrganization(
  input: CreateOrganizationRequest,
): Promise<CreateOrganizationResponse> {
  return http.post<CreateOrganizationResponse>('/v1/organizations', input);
}

/** Stub : à remplacer par l'implémentation réelle. */
export function notImplemented(): never {
  throw new Error('Not implemented: api');
}
