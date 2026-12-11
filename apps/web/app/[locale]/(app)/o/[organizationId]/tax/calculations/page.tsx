import Link from 'next/link';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

type TaxCalculation = {
  id: string;
  obligation_id: string;
  rule_id: string;
  period_start: string;
  period_end: string;
  result_amount: string;
  currency: string;
  is_official: boolean;
  is_demonstration: boolean;
  calculated_at: string;
};

export default async function TaxCalculationsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  await requireSession(locale);
  const calculations = await serverHttp.get<TaxCalculation[]>(
    `/v1/organizations/${organizationId}/tax/tax-calculations`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité"
        title="Calculs enregistrés"
        description="Résultats de calcul déjà enregistrés pour les obligations de l’organisation."
      />
      <p className="text-muted-foreground mb-5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        Cette page consulte les résultats existants. L’API ne fournit pas de route pour lancer un
        calcul fiscal depuis l’espace utilisateur ; aucun montant n’est simulé ici.
      </p>
      {calculations.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucun calcul enregistré.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Obligation</th>
                <th className="p-3">Période</th>
                <th className="p-3">Montant calculé</th>
                <th className="p-3">Statut</th>
                <th className="p-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {calculations.map((calculation) => (
                <tr key={calculation.id} className="border-t">
                  <td className="p-3">
                    <Link
                      className="text-primary hover:underline"
                      href={`/${locale}/o/${organizationId}/tax/calculations/${calculation.id}`}
                    >
                      {calculation.obligation_id}
                    </Link>
                  </td>
                  <td className="p-3">
                    {calculation.period_start} – {calculation.period_end}
                  </td>
                  <td className="p-3">
                    {new Intl.NumberFormat(locale).format(Number(calculation.result_amount))}{' '}
                    {calculation.currency}
                  </td>
                  <td className="p-3">
                    {calculation.is_demonstration
                      ? 'Démonstration'
                      : calculation.is_official
                        ? 'Officiel'
                        : 'Indicatif'}
                  </td>
                  <td className="p-3">
                    {new Date(calculation.calculated_at).toLocaleString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
