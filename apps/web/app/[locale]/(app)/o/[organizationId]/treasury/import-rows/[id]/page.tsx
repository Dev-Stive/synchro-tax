import type { ImportRowsControllerGetResponse } from '@workspace/contracts';
import { TreasuryRecordDetails } from '@/features/treasury/read-views';
import { isNotFound } from '@/lib/api/errors';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function ImportRowDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId || !/^[1-9]\d*$/.test(id)) notFound();
  let row: ImportRowsControllerGetResponse;
  try {
    row = await serverHttp.get<ImportRowsControllerGetResponse>(
      `/v1/treasury/import-rows/${encodeURIComponent(id)}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <TreasuryRecordDetails
      title={`Ligne ${row.rowNumber}`}
      description={`Lot ${row.batchId} · ${row.status}`}
      backHref={`/o/${organizationId}/treasury/import-rows?batchId=${encodeURIComponent(row.batchId)}`}
      fields={[
        {
          label: 'Lot d’import',
          value: row.batchId,
        },
        { label: 'Code d’erreur', value: row.errorCode ?? '—' },
        { label: 'Détail de l’erreur', value: row.errorDetail ?? '—' },
        { label: 'Type de ressource créée', value: row.targetType ?? '—' },
        { label: 'Identifiant de la ressource créée', value: row.targetId ?? '—' },
        { label: 'Empreinte de dédoublonnage', value: row.fingerprint ?? '—' },
        { label: 'Données reçues', value: JSON.stringify(row.raw) },
      ]}
    />
  );
}
