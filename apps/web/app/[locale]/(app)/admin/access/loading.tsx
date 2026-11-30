'use client';

/**
 * État de chargement du module Access Control.
 * Next.js l’affiche pendant la résolution de la route d’administration.
 */

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function AccessControlLoading() {
  const t = useTranslations('admin.accessControl');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loading')}
      description={t('loadingDescription')}
    />
  );
}
