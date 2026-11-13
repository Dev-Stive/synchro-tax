import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function LedgerPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('ledger')}
      links={[
        { label: t('entries'), href: org.journalEntries },
        { label: t('accounting'), href: `${org.ledger}/journals` },
        { label: t('accounting'), href: `${org.ledger}/ledger-accounts` },
        { label: t('categories'), href: `${org.ledger}/accounting-category-accounts` },
      ]}
    />
  );
}
