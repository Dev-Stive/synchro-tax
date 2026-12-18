import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function TreasuryPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;

  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('treasury')}
      links={[
        { label: t('payments'), href: org.financialAccounts },
        { label: t('payments'), href: `${org.treasury}/account-transactions` },
        { label: t('payments'), href: `${org.treasury}/import-batches` },
        { label: t('payments'), href: `${org.treasury}/import-rows` },
      ]}
    />
  );
}
