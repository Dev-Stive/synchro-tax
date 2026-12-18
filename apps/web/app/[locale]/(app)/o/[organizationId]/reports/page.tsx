import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;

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
