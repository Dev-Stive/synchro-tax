import type { ImportBatch } from '@/features/treasury/import-batches/api';
import { TreasuryRecordList, formatTreasuryDate } from '@/features/treasury/read-views';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function ImportBatchesPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  const batches = await serverHttp.get<ImportBatch[]>(
    `/v1/organizations/${organizationId}/treasury/import-batches`,
    { locale: locale as Locale, query: { limit: 100 } },
  );

  return (
    <TreasuryRecordList
      title="Lots d’import"
      description="État des imports de données de l’organisation."
      notice="L’import de relevé et l’application des lignes ne sont pas utilisables : les cas d’usage import-statement et apply-import ne sont pas implémentés. Cette page affiche uniquement les lots déjà enregistrés."
      records={batches.map((batch) => ({
        id: batch.id,
        title: `${batch.kind} · ${formatTreasuryDate(batch.created_at, locale)}`,
        description: `${batch.total_rows} lignes · ${batch.accepted_rows} acceptées · ${batch.rejected_rows} rejetées · ${batch.duplicate_rows} doublons`,
        status: batch.status,
        href: `/o/${organizationId}/treasury/import-batches/${batch.id}`,
      }))}
    />
  );
}
