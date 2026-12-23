import type {
  ImportBatchesControllerListResponse,
  ImportRowsControllerListResponse,
} from '@workspace/contracts';
import { TreasuryRecordList } from '@/features/treasury/read-views';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function ImportRowsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<{ batchId?: string | string[] }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  const search = await searchParams;
  const batchId = Array.isArray(search.batchId) ? search.batchId[0] : search.batchId;

  if (!batchId) {
    const batches = await serverHttp.get<ImportBatchesControllerListResponse>(
      '/v1/treasury/import-batches',
      { locale: locale as Locale, query: { limit: 200 } },
    );

    return (
      <TreasuryRecordList
        title="Lots d’import"
        description="Sélectionnez un lot pour consulter ses lignes et leur résultat de traitement."
        records={batches.items.map((batch) => ({
          id: batch.id,
          title: `Lot ${batch.id}`,
          description:
            batch.errorSummary ??
            `${batch.totalRows} lignes · ${batch.acceptedRows} acceptées · ${batch.rejectedRows} rejetées`,
          status: batch.status,
          href: `/o/${organizationId}/treasury/import-rows?batchId=${encodeURIComponent(batch.id)}`,
        }))}
      />
    );
  }

  const rows = await serverHttp.get<ImportRowsControllerListResponse>('/v1/treasury/import-rows', {
    locale: locale as Locale,
    query: { batchId, limit: 200 },
  });

  return (
    <TreasuryRecordList
      title="Lignes d’import"
      description={`Lignes du lot ${batchId} et résultat de traitement.`}
      records={rows.items.map((row) => ({
        id: row.id,
        title: `Ligne ${row.rowNumber}`,
        description: row.errorDetail ?? row.errorCode ?? JSON.stringify(row.raw),
        status: row.status,
        href: `/o/${organizationId}/treasury/import-rows/${row.id}`,
      }))}
    />
  );
}
