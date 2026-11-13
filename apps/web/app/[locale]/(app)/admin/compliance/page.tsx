import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminCompliancePage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('compliance')}
      links={[
        { label: t('auditEvents'), href: adminPaths.auditEvents },
        { label: t('retentionPolicies'), href: adminPaths.retentionPolicies },
      ]}
    />
  );
}
