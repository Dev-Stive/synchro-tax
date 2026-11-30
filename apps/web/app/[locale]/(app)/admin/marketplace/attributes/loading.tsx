'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Fallback de navigation du référentiel des attributs Marketplace.
 *
 * @returns Squelette accessible de la liste d'attributs.
 */
export default function Loading() {
  const t = useTranslations('marketplace.loading.attributes');

  return <RouteLoadingState variant="centered" label={t('label')} description={t('description')} />;
}
