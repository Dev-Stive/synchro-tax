import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function IntegrationsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('integrations')}
      links={[
        { label: t('integrations'), href: org.integrationConnections },
        { label: t('integrations'), href: `${org.integrations}/integration-capabilities` },
        { label: t('integrations'), href: `${org.integrations}/integration-routes` },
        { label: t('integrations'), href: `${org.integrations}/integration-health` },
      ]}
    />
  );
}
