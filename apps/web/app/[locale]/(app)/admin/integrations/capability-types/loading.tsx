import { getTranslations } from 'next-intl/server';

import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';

/** État de navigation réservé au catalogue des types de capacité. */
export default async function IntegrationCapabilityTypesLoading() {
  const t = await getTranslations('integrations.capabilityTypes');

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        title={t('page.title')}
        description={t('page.description')}
      />
      <LoadingState
        variant="centered"
        label={t('page.loading')}
        description={t('page.loadingDescription')}
      />
    </PageContainer>
  );
}
