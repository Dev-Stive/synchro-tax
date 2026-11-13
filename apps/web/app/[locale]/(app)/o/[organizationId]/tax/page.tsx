import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function TaxPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('tax')}
      links={[
        { label: t('tax'), href: org.taxObligations },
        { label: t('tax'), href: org.taxCalculations },
        { label: t('tax'), href: `${org.tax}/organization-regime-assignments` },
      ]}
    />
  );
}
