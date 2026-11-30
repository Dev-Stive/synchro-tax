'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Fallback de navigation du référentiel global de catégories.
 *
 * @returns Squelette accessible de la grille de catégories.
 */
export default function Loading() {
  const t = useTranslations('marketplace.categories.page');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loading')}
      description={t('loadingDescription')}
    />
  );
}
