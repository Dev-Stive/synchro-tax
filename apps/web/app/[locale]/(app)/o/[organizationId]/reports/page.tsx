import { AccountingSummaryReport } from './accounting-summary-report';

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  return <AccountingSummaryReport organizationId={organizationId} />;
}
