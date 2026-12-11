import type { FinancialAccount } from '@/features/treasury/financial-accounts/api';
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

export default async function FinancialAccountDetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string; id: string }>;
}) {
  const { locale, organizationId, id } = await params;
  const session = await requireSession(locale);
  if (session.currentOrganizationId !== organizationId) notFound();
  let account: FinancialAccount;
  try {
    account = await serverHttp.get<FinancialAccount>(
      `/v1/organizations/${organizationId}/treasury/financial-accounts/${id}`,
      { locale: locale as Locale },
    );
  } catch (error) {
    if (isNotFound(error)) notFound();
    throw error;
  }

  return (
    <TreasuryRecordDetails
      title={account.name}
      description={`${account.kind} · ${account.currency}`}
      backHref={`/o/${organizationId}/treasury/financial-accounts`}
      fields={[
        { label: 'Fournisseur', value: account.provider_label ?? '—' },
        { label: 'Référence masquée', value: account.masked_reference ?? '—' },
        {
          label: 'Solde d’ouverture',
          value: formatTreasuryAmount(account.opening_balance, account.currency, locale),
        },
        { label: 'Date d’ouverture', value: account.opening_date },
        { label: 'Compte comptable', value: account.ledger_account_id ?? '—' },
        { label: 'Créé le', value: formatTreasuryDate(account.created_at, locale) },
        {
          label: 'Statut',
          value: account.closed_at
            ? `Clôturé le ${formatTreasuryDate(account.closed_at, locale)}`
            : 'Ouvert',
        },
      ]}
    />
  );
}
