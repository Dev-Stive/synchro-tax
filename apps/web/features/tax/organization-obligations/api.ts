/**
 * Rôle : Appels API pour `organization_obligations` : liste, détail.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : organization_obligations
 *
 * À implémenter :
 *   - export async function listOrganizationObligations()
 *   - export async function getOrganizationObligations(id: string)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { http } from '@/lib/api/client';

export type OrganizationObligation = {
  id: string;
  organization_id: string;
  obligation_type_id: string;
  rule_id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  status: string;
  generated_at: string;
  completed_at: string | null;
  waived_reason: string | null;
};

export const organizationObligationsApi = {
  list: (organizationId: string, limit = 50) =>
    http.get<OrganizationObligation[]>(
      `/v1/organizations/${organizationId}/tax/organization-obligations`,
      { query: { limit } },
    ),
  get: (organizationId: string, id: string) =>
    http.get<OrganizationObligation>(
      `/v1/organizations/${organizationId}/tax/organization-obligations/${id}`,
    ),
};
