import type { FinancialAccount } from '@/features/treasury/financial-accounts/api';
import { TreasuryRecordList, formatTreasuryAmount } from '@/features/treasury/read-views';
import { serverHttp } from '@/lib/api/server';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/session';

export default async function FinancialAccountsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  const accounts = await serverHttp.get<FinancialAccount[]>(
    `/v1/organizations/${organizationId}/treasury/financial-accounts`,
    { locale: locale as Locale, query: { limit: 100 } },
  );

  return (
    <TreasuryRecordList
      title="Comptes financiers"
      description="Comptes de trésorerie enregistrés pour cette organisation."
      records={accounts.map((account) => ({
        id: account.id,
        title: account.name,
        description: `${account.kind} · ${account.currency} · Solde d’ouverture : ${formatTreasuryAmount(account.opening_balance, account.currency, locale)}${account.provider_label ? ` · ${account.provider_label}` : ''}`,
        status: account.closed_at ? 'Clôturé' : 'Ouvert',
        href: `/o/${organizationId}/treasury/financial-accounts/${account.id}`,
      }))}
    />
  );
}
