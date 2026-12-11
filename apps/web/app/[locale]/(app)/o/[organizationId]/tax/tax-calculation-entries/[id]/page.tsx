import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

type CalculationEntry = {
  calculation_id: string;
  accounting_entry_id: string;
  amount_used: string;
  organization_id: string;
};

export default async function CalculationEntriesDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  await requireSession(locale);
  let entries: CalculationEntry[];
  try {
    entries = await serverHttp.get<CalculationEntry[]>(
      `/v1/organizations/${organizationId}/tax/tax-calculation-entries/${id}`,
      { locale: locale as Locale },
    );
  } catch {
    notFound();
  }
  return (
    <PageContainer size="default">
      <Link
        className="text-primary text-sm hover:underline"
        href={`/${locale}/o/${organizationId}/tax/calculations/${id}`}
      >
        ← Détail du calcul
      </Link>
      <PageHeader
        eyebrow="Justificatifs du calcul"
        title="Écritures retenues"
        description="Lignes comptables intégrées à cette estimation."
      />
      {entries.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucune écriture rattachée à ce calcul.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Écriture comptable</th>
                <th className="p-3">Montant utilisé</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.accounting_entry_id} className="border-t">
                  <td className="p-3">{entry.accounting_entry_id}</td>
                  <td className="p-3">{entry.amount_used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
