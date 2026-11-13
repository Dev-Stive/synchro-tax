import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminAppPlatformPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('applications')}
      links={[
        { label: t('appListings'), href: adminPaths.appListings },
        { label: t('extensionPoints'), href: adminPaths.extensionPoints },
        { label: t('appPlans'), href: adminPaths.appPlans },
        { label: t('appVersions'), href: adminPaths.appVersions },
        { label: t('appCredentials'), href: adminPaths.appCredentials },
        { label: t('apiScopes'), href: adminPaths.apiScopes },
        { label: t('webhookTopics'), href: adminPaths.webhookTopics },
        { label: t('apiRateLimitPolicies'), href: adminPaths.apiRateLimitPolicies },
      ]}
    />
  );
}
