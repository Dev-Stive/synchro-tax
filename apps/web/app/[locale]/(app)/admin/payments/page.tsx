import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { adminPaths } from '@/lib/constants/routes';

export default async function AdminPaymentsPage() {
  const t = await getTranslations('navigation.sidebar');
  return (
    <ModuleIndex
      title={t('payments')}
      links={[{ label: t('paymentProviders'), href: adminPaths.paymentProviders }]}
    />
  );
}
