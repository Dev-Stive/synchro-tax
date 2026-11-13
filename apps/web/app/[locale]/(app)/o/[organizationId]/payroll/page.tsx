import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function PayrollPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('payroll')}
      links={[
        { label: t('members'), href: org.employees },
        { label: t('payroll'), href: org.payrollRuns },
        { label: t('payroll'), href: org.payrollLines },
      ]}
    />
  );
}
