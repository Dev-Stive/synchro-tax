import type { AccountTransaction } from '@/features/treasury/account-transactions/api';
import { TreasuryRecordList, formatTreasuryAmount } from '@/features/treasury/read-views';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function AccountTransactionsPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  const { locale, organizationId } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  const transactions = await serverHttp.get<AccountTransaction[]>(
    `/v1/organizations/${organizationId}/treasury/account-transactions`,
    { locale: locale as Locale, query: { limit: 100 } },
  );

  return (
    <TreasuryRecordList
      title="Mouvements de comptes"
      description="Mouvements enregistrés par l’organisation."
      notice="Le rapprochement des transactions n’est pas disponible : le cas d’usage backend match-transactions n’est pas implémenté. Les statuts affichés sont ceux déjà enregistrés."
      records={transactions.map((transaction) => ({
        id: transaction.id,
        title: transaction.description,
        description: `${transaction.occurred_on} · ${formatTreasuryAmount(transaction.amount, transaction.currency, locale)} · ${transaction.source}`,
        status: transaction.match_status,
        href: `/o/${organizationId}/treasury/account-transactions/${transaction.id}`,
      }))}
    />
  );
}
