import { http } from '@/lib/api/client';

export type FinancialAccount = {
  id: string;
  organization_id: string;
  kind: 'cash' | 'bank' | 'mobile_money' | 'other';
  name: string;
  currency: string;
  provider_label: string | null;
  masked_reference: string | null;
  opening_balance: string;
  opening_date: string;
  ledger_account_id: string | null;
  created_at: string;
  closed_at: string | null;
};

const base = (organizationId: string) =>
  `/v1/organizations/${organizationId}/treasury/financial-accounts`;

export const financialAccountsApi = {
  list: (organizationId: string, limit = 100) =>
    http.get<FinancialAccount[]>(base(organizationId), { query: { limit } }),
  get: (organizationId: string, id: string) =>
    http.get<FinancialAccount>(`${base(organizationId)}/${id}`),
};
