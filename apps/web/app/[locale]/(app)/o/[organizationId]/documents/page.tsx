import { getTranslations } from 'next-intl/server';

import { ModuleIndex } from '@/components/layout/module-index';
import { orgPaths } from '@/lib/constants/routes';

export default async function DocumentsPage({
  params,
}: {
  params: Promise<{ organizationId: string }>;
}) {
  const { organizationId } = await params;
  const org = orgPaths(organizationId);
  const t = await getTranslations('navigation.sidebar');

  return (
    <ModuleIndex
      title={t('documents')}
      links={[
        { label: t('documents'), href: `${org.documents}/documents` },
        { label: t('documents'), href: `${org.documents}/document-links` },
        { label: t('documents'), href: `${org.documents}/document-timestamps` },
      ]}
    />
  );
}
