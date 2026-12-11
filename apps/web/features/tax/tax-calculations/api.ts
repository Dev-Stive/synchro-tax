/**
 * Rôle : Appels API pour `tax_calculations` : liste, détail.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : tax_calculations
 *
 * À implémenter :
 *   - export async function listTaxCalculations()
 *   - export async function getTaxCalculations(id: string)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { http } from '@/lib/api/client';

export type TaxCalculationRecord = {
  id: string;
  organization_id: string;
  obligation_id: string;
  rule_id: string;
  period_start: string;
  period_end: string;
  inputs: Record<string, unknown>;
  result_amount: string;
  currency: string;
  explanation: Record<string, unknown> | unknown[];
  is_official: boolean;
  is_demonstration: boolean;
  calculated_at: string;
};

export const taxCalculationsApi = {
  list: (organizationId: string, limit = 50) =>
    http.get<TaxCalculationRecord[]>(`/v1/organizations/${organizationId}/tax/tax-calculations`, {
      query: { limit },
    }),
  get: (organizationId: string, id: string) =>
    http.get<TaxCalculationRecord>(
      `/v1/organizations/${organizationId}/tax/tax-calculations/${id}`,
    ),
};
