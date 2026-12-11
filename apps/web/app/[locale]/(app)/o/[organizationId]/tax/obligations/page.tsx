import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';

type Obligation = {
  id: string;
  obligation_type_id: string;
  period_start: string;
  period_end: string;
  due_date: string;
  status: string;
  generated_at: string;
  completed_at: string | null;
};

export default async function ObligationsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  await requireSession(locale);
  const items = await serverHttp.get<Obligation[]>(
    `/v1/organizations/${organizationId}/tax/organization-obligations`,
    { locale: locale as Locale, query: { limit: 200 } },
  );
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Fiscalité"
        title="Obligations fiscales"
        description="Obligations enregistrées pour cette organisation."
      />
      {items.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">
          Aucune obligation fiscale enregistrée.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3">Type</th>
                <th className="p-3">Période</th>
                <th className="p-3">Échéance</th>
                <th className="p-3">Statut</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr className="border-t" key={item.id}>
                  <td className="p-3">{item.obligation_type_id}</td>
                  <td className="p-3">
                    {item.period_start} – {item.period_end}
                  </td>
                  <td className="p-3">{item.due_date}</td>
                  <td className="p-3">{item.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
