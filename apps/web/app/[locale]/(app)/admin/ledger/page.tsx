import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminLedgerPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('ledger')}
      links={[{ label: t('accountPlans'), href: adminPaths.accountPlans }]}
    />
  );
}
