import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminSupportPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('support')}
      links={[
        { label: t('supportTickets'), href: adminPaths.supportTickets },
        { label: t('supportTicketMessages'), href: adminPaths.supportTicketMessages },
      ]}
    />
  );
}
