'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/** Chargement des taux correspondant à la devise parente. */
export default function CurrencyExchangeRatesLoading() {
  const t = useTranslations('admin.reference.exchangeRates.page');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loadingRates')}
      description={t('description')}
    />
  );
}
