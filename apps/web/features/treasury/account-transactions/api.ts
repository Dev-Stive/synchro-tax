import { http } from '@/lib/api/client';

export type AccountTransaction = {
  id: string;
  organization_id: string;
  financial_account_id: string;
  occurred_on: string;
  amount: string;
  currency: string;
  description: string;
  external_id: string | null;
  source: 'manual' | 'import' | 'api' | 'provider';
  match_status: 'unmatched' | 'matched' | 'ignored';
  accounting_entry_id: string | null;
  import_batch_id: string | null;
  created_at: string;
};

const base = (organizationId: string) =>
  `/v1/organizations/${organizationId}/treasury/account-transactions`;

export const accountTransactionsApi = {
  list: (organizationId: string, limit = 100) =>
    http.get<AccountTransaction[]>(base(organizationId), { query: { limit } }),
  get: (organizationId: string, id: string) =>
    http.get<AccountTransaction>(`${base(organizationId)}/${id}`),
};
