'use client';

import { useTranslations } from 'next-intl';

import { PageContainer } from '@/components/layout/page-container';
import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function PlannedOrganizationResourceLoading() {
  const t = useTranslations('admin.organizationAudits.scopedResourceCatalog');

  return (
    <PageContainer as="main" size="wide">
      <RouteLoadingState
        variant="centered"
        label={t('loading')}
        description={t('loadingDescription')}
      />
    </PageContainer>
  );
}
