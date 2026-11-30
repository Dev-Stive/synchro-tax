'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/** Chargement des schémas d’identifiant nationaux du pays courant. */
export default function CountryIdentifierSchemesLoading() {
  const t = useTranslations('admin.reference.identifierSchemes.page');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loadingSchemes')}
      description={t('description')}
    />
  );
}
