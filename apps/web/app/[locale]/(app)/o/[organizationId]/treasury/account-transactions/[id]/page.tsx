import type { AccountTransaction } from '@/features/treasury/account-transactions/api';
import {
  TreasuryRecordDetails,
  formatTreasuryAmount,
  formatTreasuryDate,
} from '@/features/treasury/read-views';
import { isNotFound } from '@/lib/api/errors';
import { serverHttp } from '@/lib/api/server';
import { requireSession } from '@/lib/auth/session';
import type { Locale } from '@/i18n/routing';
import { notFound } from 'next/navigation';

export default async function AccountTransactionDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  let transaction: AccountTransaction;
  try {
    transaction = await serverHttp.get<AccountTransaction>(
      `/v1/organizations/${organizationId}/treasury/account-transactions/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <TreasuryRecordDetails
      title={transaction.description}
      description={`${transaction.occurred_on} · ${transaction.match_status}`}
      backHref={`/o/${organizationId}/treasury/account-transactions`}
      notice="Le rapprochement n’est pas exécutable depuis cette fiche : le cas d’usage backend match-transactions n’est pas implémenté."
      fields={[
        {
          label: 'Montant',
          value: formatTreasuryAmount(transaction.amount, transaction.currency, locale),
        },
        {
          label: 'Compte financier',
          value: transaction.financial_account_id,
          href: `/o/${organizationId}/treasury/financial-accounts/${transaction.financial_account_id}`,
        },
        { label: 'Source', value: transaction.source },
        { label: 'Statut de rapprochement', value: transaction.match_status },
        { label: 'Identifiant externe', value: transaction.external_id ?? '—' },
        { label: 'Écriture comptable', value: transaction.accounting_entry_id ?? '—' },
        {
          label: 'Lot d’import',
          value: transaction.import_batch_id ?? '—',
          href: transaction.import_batch_id
            ? `/o/${organizationId}/treasury/import-batches/${transaction.import_batch_id}`
            : undefined,
        },
        { label: 'Créé le', value: formatTreasuryDate(transaction.created_at, locale) },
      ]}
    />
  );
}
