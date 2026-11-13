import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminIntegrationsPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('integrations')}
      links={[
        { label: t('integrationProviders'), href: adminPaths.integrationProviders },
        {
          label: t('integrationCapabilityTypes'),
          href: adminPaths.integrationCapabilityTypes,
        },
      ]}
    />
  );
}
