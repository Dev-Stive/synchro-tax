import Link from 'next/link';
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

export default async function CalculationEntriesPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  await requireSession(locale);
  const rows = await serverHttp.get<CalculationEntry[]>(
    `/v1/organizations/${organizationId}/tax/tax-calculation-entries`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité"
        title="Écritures utilisées"
        description="Écritures comptables rattachées aux calculs fiscaux."
      />
      {rows.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucune écriture utilisée dans les calculs.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Calcul</th>
                <th className="p-3">Écriture comptable</th>
                <th className="p-3">Montant retenu</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr className="border-t" key={`${row.calculation_id}:${row.accounting_entry_id}`}>
                  <td className="p-3">
                    <Link
                      className="text-primary hover:underline"
                      href={`/${locale}/o/${organizationId}/tax/calculations/${row.calculation_id}`}
                    >
                      {row.calculation_id}
                    </Link>
                  </td>
                  <td className="p-3">{row.accounting_entry_id}</td>
                  <td className="p-3">{row.amount_used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
