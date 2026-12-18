import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function PaymentsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('payments')}
      links={[
        { label: t('payments'), href: org.paymentAttempts },
        { label: t('payments'), href: org.paymentReceipts },
        { label: t('payments'), href: `${org.payments}/payment-events` },
      ]}
    />
  );
}
