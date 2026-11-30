'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function AccountPlansLoading() {
  const t = useTranslations('navigation.sidebar');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('accountPlans')}
      description={t('accountPlansDescription')}
    />
  );
}
