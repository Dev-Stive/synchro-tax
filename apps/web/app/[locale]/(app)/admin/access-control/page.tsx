import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminAccessControlPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('accessControl')}
      links={[
        { label: t('roles'), href: adminPaths.roles },
        { label: t('permissions'), href: adminPaths.permissions },
        { label: t('rolePermissions'), href: adminPaths.rolePermissions },
        { label: t('platformRoleAssignments'), href: adminPaths.platformRoleAssignments },
      ]}
    />
  );
}
