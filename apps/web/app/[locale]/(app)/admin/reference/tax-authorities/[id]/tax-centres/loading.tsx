'use client';

/**
 * Rôle : indiquer le chargement des centres d’une administration fiscale.
 * Utilisé automatiquement par Next.js pour la route imbriquée des centres.
 */
import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function TaxCentresLoading() {
  const t = useTranslations('admin.reference.taxCentres');
  return (
    <RouteLoadingState
      variant="centered"
      label={t('detail.loading')}
      description={t('detail.loadingDescription')}
    />
  );
}
