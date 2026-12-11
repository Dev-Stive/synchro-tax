import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

type Obligation = {
  id: string;
  obligation_type_id: string;
  rule_id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  status: string;
  generated_at: string;
  completed_at: string | null;
  waived_reason: string | null;
};

export default async function ObligationDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  await requireSession(locale);
  let item: Obligation;
  try {
    item = await serverHttp.get<Obligation>(
      `/v1/organizations/${organizationId}/tax/organization-obligations/${id}`,
      { locale: locale as Locale },
    );
  } catch {
    notFound();
  }
  return (
    <PageContainer size="default">
      <Link
        className="text-primary text-sm hover:underline"
        href={`/${locale}/o/${organizationId}/tax/obligations`}
      >
        ← Obligations fiscales
      </Link>
      <PageHeader
        eyebrow="Obligation fiscale"
        title={item.obligation_type_id}
        description={`Période ${item.period_start} – ${item.period_end}`}
      />
      <dl className="bg-card grid gap-4 rounded-xl border p-5 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-sm">Échéance</dt>
          <dd className="mt-1 font-medium">{item.due_date}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Statut</dt>
          <dd className="mt-1 font-medium">{item.status}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Règle applicable</dt>
          <dd className="mt-1 break-all font-medium">{item.rule_id}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-sm">Générée le</dt>
          <dd className="mt-1 font-medium">{new Date(item.generated_at).toLocaleString(locale)}</dd>
        </div>
        {item.completed_at && (
          <div>
            <dt className="text-muted-foreground text-sm">Terminée le</dt>
            <dd className="mt-1 font-medium">
              {new Date(item.completed_at).toLocaleString(locale)}
            </dd>
          </div>
        )}
        {item.waived_reason && (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground text-sm">Motif de dispense</dt>
            <dd className="mt-1 font-medium">{item.waived_reason}</dd>
          </div>
        )}
      </dl>
    </PageContainer>
  );
}
