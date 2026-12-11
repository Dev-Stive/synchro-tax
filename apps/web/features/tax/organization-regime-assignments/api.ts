/**
 * Rôle : Appels API pour `organization_regime_assignments` : liste, détail.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : organization_regime_assignments
 *
 * À implémenter :
 *   - export async function listOrganizationRegimeAssignments()
 *   - export async function getOrganizationRegimeAssignments(id: string)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { http } from '@/lib/api/client';

export type OrganizationRegimeAssignmentRecord = {
  id: string;
  organization_id: string;
  regime_id: string;
  valid_during: string;
  source: string;
  assigned_by: string | null;
  created_at: string;
};

export const organizationRegimeAssignmentsApi = {
  list: (organizationId: string, limit = 50) =>
    http.get<OrganizationRegimeAssignmentRecord[]>(
      `/v1/organizations/${organizationId}/tax/organization-regime-assignments`,
      { query: { limit } },
    ),
  get: (organizationId: string, id: string) =>
    http.get<OrganizationRegimeAssignmentRecord>(
      `/v1/organizations/${organizationId}/tax/organization-regime-assignments/${id}`,
    ),
};
