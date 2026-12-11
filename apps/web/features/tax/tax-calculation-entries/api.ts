/**
 * Rôle : Appels API pour `tax_calculation_entries` : liste, détail.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : tax_calculation_entries
 *
 * À implémenter :
 *   - export async function listTaxCalculationEntries()
 *   - export async function getTaxCalculationEntries(id: string)
 *
 * À respecter :
 *   - Utiliser fetch typé depuis lib/api/client.ts.
 *   - Jamais de logique métier ici — seulement appels HTTP.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { http } from '@/lib/api/client';

export type TaxCalculationEntryRecord = {
  calculation_id: string;
  accounting_entry_id: string;
  organization_id: string;
  amount_used: string;
};

export const taxCalculationEntriesApi = {
  list: (organizationId: string, limit = 50) =>
    http.get<TaxCalculationEntryRecord[]>(
      `/v1/organizations/${organizationId}/tax/tax-calculation-entries`,
      { query: { limit } },
    ),
  listForCalculation: (organizationId: string, calculationId: string) =>
    http.get<TaxCalculationEntryRecord[]>(
      `/v1/organizations/${organizationId}/tax/tax-calculation-entries/${calculationId}`,
    ),
};
