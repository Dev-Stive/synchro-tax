import Link from 'next/link';
import { notFound } from 'next/navigation';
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
  inputs: Record<string, unknown>;
  result_amount: string;
  currency: string;
  explanation: Record<string, unknown> | unknown[];
  is_official: boolean;
  is_demonstration: boolean;
  calculated_at: string;
  supersedes_id: string | null;
};

export default async function TaxCalculationDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  await requireSession(locale);
  let calculation: TaxCalculation;
  try {
    calculation = await serverHttp.get<TaxCalculation>(
      `/v1/organizations/${organizationId}/tax/tax-calculations/${id}`,
      { locale: locale as Locale },
    );
  } catch {
    notFound();
  }
  return (
    <PageContainer size="default">
      <Link
        className="text-primary text-sm hover:underline"
        href={`/${locale}/o/${organizationId}/tax/calculations`}
      >
        ← Estimations fiscales
      </Link>
      <PageHeader
        eyebrow={
          calculation.is_demonstration
            ? 'Démonstration'
            : calculation.is_official
              ? 'Calcul officiel'
              : 'Estimation indicative'
        }
        title={`${new Intl.NumberFormat(locale).format(Number(calculation.result_amount))} ${calculation.currency}`}
        description={`Période ${calculation.period_start} – ${calculation.period_end}`}
      />
      <dl className="bg-card grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-sm">Obligation</dt>
          <dd className="mt-1 break-all font-medium">{calculation.obligation_id}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Règle</dt>
          <dd className="mt-1 break-all font-medium">{calculation.rule_id}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Calculé le</dt>
          <dd className="mt-1 font-medium">
            {new Date(calculation.calculated_at).toLocaleString(locale)}
          </dd>
        </div>
        {calculation.supersedes_id && (
          <div>
            <dt className="text-muted-foreground text-sm">Remplace le calcul</dt>
            <dd className="mt-1 break-all font-medium">{calculation.supersedes_id}</dd>
          </div>
        )}
      </dl>
      <section className="bg-card rounded-xl border p-5">
        <h2 className="font-semibold">Explication fournie par le moteur</h2>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-sm">
          {JSON.stringify(calculation.explanation, null, 2)}
        </pre>
      </section>
    </PageContainer>
  );
}
