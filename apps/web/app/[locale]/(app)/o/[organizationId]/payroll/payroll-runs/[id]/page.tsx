import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireOrganization } from '@/lib/auth/session';
import { PERMISSION } from '@/lib/constants/permissions';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { FinalizePayrollRunButton } from '@/features/payroll/payroll-runs/finalize-payroll-run-button';

type PayrollRun = {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  currency: string;
  employee_count: number;
  gross_total: string;
  deductions_total: string;
  created_at: string;
  finalized_at: string | null;
};

export default async function PayrollRunDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const { session } = await requireOrganization(organizationId, locale);
  let run: PayrollRun;
  try {
    run = await serverHttp.get<PayrollRun>(
      `/v1/organizations/${organizationId}/payroll/payroll-runs/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 404)
      notFound();
    throw error;
  }
  const money = (value: string) =>
    `${new Intl.NumberFormat(locale).format(Number(value))} ${run.currency}`;
  const canFinalize =
    session.organizationPermissions[organizationId]?.includes(PERMISSION.PAYROLL_WRITE) ?? false;
  return (
    <PageContainer size="default">
      <Link
        className="text-primary text-sm hover:underline"
        href={`/${locale}/o/${organizationId}/payroll/payroll-runs`}
      >
        ← Lots de paie
      </Link>
      <PageHeader
        eyebrow="Lot de paie"
        title={`${run.period_start} – ${run.period_end}`}
        description={`État : ${run.status}`}
      />
      <dl className="bg-card grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-sm">Salariés</dt>
          <dd className="mt-1 font-medium">{run.employee_count}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Salaires bruts</dt>
          <dd className="mt-1 font-medium">{money(run.gross_total)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Retenues</dt>
          <dd className="mt-1 font-medium">{money(run.deductions_total)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Créé le</dt>
          <dd className="mt-1 font-medium">{new Date(run.created_at).toLocaleString(locale)}</dd>
        </div>
        {run.finalized_at && (
          <div>
            <dt className="text-muted-foreground text-sm">Finalisé le</dt>
            <dd className="mt-1 font-medium">
              {new Date(run.finalized_at).toLocaleString(locale)}
            </dd>
          </div>
        )}
      </dl>
      <Link
        className="hover:bg-muted mb-5 inline-flex rounded-md border px-4 py-2 text-sm"
        href={`/${locale}/o/${organizationId}/payroll/payroll-lines?runId=${run.id}`}
      >
        Consulter les lignes de paie
      </Link>
      {canFinalize && run.status === 'draft' && run.employee_count > 0 && (
        <FinalizePayrollRunButton organizationId={organizationId} runId={run.id} />
      )}
    </PageContainer>
  );
}
