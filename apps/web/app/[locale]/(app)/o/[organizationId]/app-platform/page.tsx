import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function AppPlatformPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('applications')}
      links={[
        { label: t('applications'), href: org.installedApps },
        { label: t('applications'), href: `${org.appPlatform}/app-subscriptions` },
        { label: t('applications'), href: `${org.appPlatform}/webhook-subscriptions` },
        { label: t('applications'), href: `${org.appPlatform}/app-access-tokens` },
      ]}
    />
  );
}
