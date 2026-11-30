'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Fallback de navigation du référentiel des types de produits.
 *
 * @returns Squelette accessible de la liste des types.
 */
export default function Loading() {
  const t = useTranslations('marketplace.loading.productTypes');

  return <RouteLoadingState variant="centered" label={t('label')} description={t('description')} />;
}
