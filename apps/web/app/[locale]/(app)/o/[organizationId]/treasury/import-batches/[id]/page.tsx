import type { ImportBatch } from '@/features/treasury/import-batches/api';
import { TreasuryRecordDetails, formatTreasuryDate } from '@/features/treasury/read-views';
import { isNotFound } from '@/lib/api/errors';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function ImportBatchDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  let batch: ImportBatch;
  try {
    batch = await serverHttp.get<ImportBatch>(
      `/v1/organizations/${organizationId}/treasury/import-batches/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <TreasuryRecordDetails
      title={`Lot ${batch.id}`}
      description={`${batch.kind} · ${batch.status}`}
      backHref={`/o/${organizationId}/treasury/import-batches`}
      notice="Ce lot est consultable, mais l’import de relevé et son application ne sont pas exécutables : les cas d’usage backend import-statement et apply-import ne sont pas implémentés."
      fields={[
        { label: 'Total de lignes', value: String(batch.total_rows) },
        { label: 'Acceptées', value: String(batch.accepted_rows) },
        { label: 'Rejetées', value: String(batch.rejected_rows) },
        { label: 'Doublons', value: String(batch.duplicate_rows) },
        {
          label: 'Compte financier',
          value: batch.financial_account_id ?? '—',
          href: batch.financial_account_id
            ? `/o/${organizationId}/treasury/financial-accounts/${batch.financial_account_id}`
            : undefined,
        },
        { label: 'Document source', value: batch.source_document_id ?? '—' },
        { label: 'Résumé des erreurs', value: batch.error_summary ?? '—' },
        { label: 'Créé le', value: formatTreasuryDate(batch.created_at, locale) },
        { label: 'Appliqué le', value: formatTreasuryDate(batch.applied_at, locale) },
      ]}
    />
  );
}
