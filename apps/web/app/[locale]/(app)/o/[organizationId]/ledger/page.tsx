import { LedgerOverviewPage } from '@/features/ledger/connected-pages';

export default function LedgerPage({ params }: { params: Promise<{ organizationId: string }> }) {
  return <LedgerOverviewPage params={params} />;
}
