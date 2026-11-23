import { getTranslations } from 'next-intl/server';

import { DemoAccountingReports } from '@/components/accounting/demo-reports';
import { ModuleIndex } from '@/components/layout/module-index';
import { isMockAuthEnabled, MOCK_ORGANIZATION_ID } from '@/lib/auth/mock-auth';
import { orgPaths } from '@/lib/constants/routes';

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  if (isMockAuthEnabled() && organizationId === MOCK_ORGANIZATION_ID) {
    return <DemoAccountingReports organizationId={organizationId} />;
  }

  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('reports')}
      links={[
        { label: t('accounting'), href: org.ledger },
        { label: t('payments'), href: org.treasury },
        { label: t('invoicing'), href: org.invoices },
        { label: t('tax'), href: org.tax },
      ]}
    />
  );
}
