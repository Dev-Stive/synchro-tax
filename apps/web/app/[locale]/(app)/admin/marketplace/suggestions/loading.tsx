'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Fallback de navigation des suggestions de types Marketplace.
 *
 * @returns Squelette accessible de la liste de suggestions.
 */
export default function Loading() {
  const t = useTranslations('marketplace.loading.suggestions');

  return <RouteLoadingState variant="centered" label={t('label')} description={t('description')} />;
}
