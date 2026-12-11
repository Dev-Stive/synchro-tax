import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';

export default async function OrganizationsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const settingsPath = `/o/${organizationId}/settings`;
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('organizations')}
      links={[
        { label: t('members'), href: `${settingsPath}/memberships` },
        { label: t('members'), href: `${settingsPath}/invitations` },
        { label: t('roles'), href: `${settingsPath}/access-grants` },
        { label: t('identifiers'), href: `${settingsPath}/identifiers` },
        { label: t('overview'), href: `${settingsPath}/fiscal-years` },
        { label: t('overview'), href: `${settingsPath}/verifications` },
      ]}
    />
  );
}
