import { http } from '@/lib/api/client';

export type ImportBatch = {
  id: string;
  organization_id: string;
  kind: 'bank_statement' | 'accounting_entries' | 'parties' | 'invoices';
  source_document_id: string | null;
  financial_account_id: string | null;
  status: 'uploaded' | 'validated' | 'applied' | 'failed' | 'cancelled';
  total_rows: number;
  accepted_rows: number;
  rejected_rows: number;
  duplicate_rows: number;
  error_summary: string | null;
  created_by: string;
  created_at: string;
  applied_at: string | null;
  applied_by: string | null;
};

const base = (organizationId: string) =>
  `/v1/organizations/${organizationId}/treasury/import-batches`;

export const importBatchesApi = {
  list: (organizationId: string, limit = 100) =>
    http.get<ImportBatch[]>(base(organizationId), { query: { limit } }),
  get: (organizationId: string, id: string) =>
    http.get<ImportBatch>(`${base(organizationId)}/${id}`),
};
