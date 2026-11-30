'use client';

/**
 * État de chargement des permissions d’un rôle.
 */

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

export default function RolePermissionsLoading() {
  const t = useTranslations('admin.accessControl.rolePermissions');

  return (
    <RouteLoadingState
      variant="centered"
      label={t('loading')}
      description={t('loadingDescription')}
    />
  );
}
