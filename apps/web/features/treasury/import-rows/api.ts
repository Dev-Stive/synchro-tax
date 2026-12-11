import { http } from '@/lib/api/client';

export type ImportRow = {
  id: string;
  organization_id: string;
  batch_id: string;
  row_number: number;
  status: 'accepted' | 'rejected' | 'duplicate';
  fingerprint: string | null;
  raw: Record<string, unknown>;
  error_code: string | null;
  error_detail: string | null;
  target_type: string | null;
  target_id: string | null;
};

const base = (organizationId: string) => `/v1/organizations/${organizationId}/treasury/import-rows`;

export const importRowsApi = {
  list: (organizationId: string, limit = 100) =>
    http.get<ImportRow[]>(base(organizationId), { query: { limit } }),
  get: (organizationId: string, id: string) => http.get<ImportRow>(`${base(organizationId)}/${id}`),
};
