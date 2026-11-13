import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminNotificationsPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('notifications')}
      links={[{ label: t('messageTemplates'), href: adminPaths.messageTemplates }]}
    />
  );
}
