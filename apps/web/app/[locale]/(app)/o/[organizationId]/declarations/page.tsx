import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function DeclarationsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('declarations')}
      links={[
        { label: t('cases'), href: org.declarationCases },
        { label: t('declarations'), href: `${org.declarations}/declaration-events` },
        { label: t('declarations'), href: `${org.declarations}/declaration-review-flags` },
      ]}
    />
  );
}
