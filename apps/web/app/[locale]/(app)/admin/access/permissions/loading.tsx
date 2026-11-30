'use client';

/**
 * État de chargement de la liste des permissions Access Control.
 */

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function PermissionsLoading() {
  const t = useTranslations('admin.accessControl.resources.permissions.detail');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loading')}
      description={t('loadingDescription')}
    />
  );
}
