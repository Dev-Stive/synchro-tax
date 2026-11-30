'use client';

/**
 * Rôle : présenter un état de chargement identifié pour les taux de change.
 * Utilisé automatiquement par Next.js pendant le chargement de la route.
 */
import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function ExchangeRatesLoading() {
  const t = useTranslations('admin.reference.exchangeRates');
  return (
    <RouteLoadingState
      variant="centered"
      label={t('detail.loading')}
      description={t('detail.loadingDescription')}
    />
  );
}
