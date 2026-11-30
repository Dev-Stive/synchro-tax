'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/** Chargement de la liste d’administrations fiscales d’un pays. */
export default function CountryTaxAuthoritiesLoading() {
  const t = useTranslations('admin.reference.taxAuthorities.page');

  return (
    <RouteLoadingState variant="centered" label={t('loading')} description={t('description')} />
  );
}
