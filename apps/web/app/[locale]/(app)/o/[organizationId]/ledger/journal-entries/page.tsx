import { AccountingEntriesListPage } from '@/features/accounting/connected-pages';

export default function JournalEntriesPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  return <AccountingEntriesListPage params={params} />;
}
