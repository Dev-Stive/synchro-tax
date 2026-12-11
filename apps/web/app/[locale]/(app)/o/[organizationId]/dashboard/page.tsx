import { OrganizationDashboard } from '@/features/dashboard/organization-dashboard';

export default function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
}) {
  return <OrganizationDashboard params={params} />;
}
