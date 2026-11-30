'use client';

/**
 * État de chargement de la liste des grants de rôles plateforme.
 */

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function GrantsLoading() {
  const t = useTranslations('admin.accessControl.resources.grants.detail');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loading')}
      description={t('loadingDescription')}
    />
  );
}
