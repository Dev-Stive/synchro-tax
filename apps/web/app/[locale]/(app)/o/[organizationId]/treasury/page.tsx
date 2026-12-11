import type { AccountTransaction } from '@/features/treasury/account-transactions/api';
import type { FinancialAccount } from '@/features/treasury/financial-accounts/api';
import type { ImportBatch } from '@/features/treasury/import-batches/api';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { requireSession } from '@/lib/auth/session';
import { serverHttp } from '@/lib/api/server';
import { notFound } from 'next/navigation';

export default async function TreasuryPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  const [accounts, transactions, batches] = await Promise.all([
    serverHttp.get<FinancialAccount[]>(
      `/v1/organizations/${organizationId}/treasury/financial-accounts`,
      { locale: locale as Locale, query: { limit: 100 } },
    ),
    serverHttp.get<AccountTransaction[]>(
      `/v1/organizations/${organizationId}/treasury/account-transactions`,
      { locale: locale as Locale, query: { limit: 100 } },
    ),
    serverHttp.get<ImportBatch[]>(`/v1/organizations/${organizationId}/treasury/import-batches`, {
      locale: locale as Locale,
      query: { limit: 100 },
    }),
  ]);
  const links = [
    {
      title: 'Comptes financiers',
      href: `/o/${organizationId}/treasury/financial-accounts`,
      count: accounts.length,
    },
    {
      title: 'Mouvements',
      href: `/o/${organizationId}/treasury/account-transactions`,
      count: transactions.length,
    },
    {
      title: 'Lots d’import',
      href: `/o/${organizationId}/treasury/import-batches`,
      count: batches.length,
    },
    {
      title: 'Lignes d’import',
      href: `/o/${organizationId}/treasury/import-rows`,
      count: undefined,
    },
  ];

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow="Organisation"
        title="Trésorerie"
        description="Consultez les comptes, mouvements et imports enregistrés pour cette organisation."
      />
      <p className="text-muted-foreground rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        Les lectures des comptes, mouvements et imports sont disponibles. L’import de relevé,
        l’application des lignes et le rapprochement ne sont pas exécutables : les cas d’usage
        import-statement, apply-import et match-transactions ne sont pas implémentés.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="bg-card hover:border-primary/50 rounded-xl border p-5 transition-colors"
          >
            <h2 className="font-medium">{item.title}</h2>
            <p className="mt-2 text-2xl font-semibold">{item.count ?? 'Voir'}</p>
            <p className="text-muted-foreground text-sm">
              {item.count === undefined
                ? 'Consulter les données réelles'
                : 'Enregistrements disponibles'}
            </p>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
