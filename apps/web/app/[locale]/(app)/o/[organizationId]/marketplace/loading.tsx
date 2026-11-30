'use client';

import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/**
 * Fallback du tableau de bord Marketplace de l'organisation.
 *
 * @returns Squelette localisé de l'accueil Marketplace organisationnel.
 */
export default function Loading() {
  const t = useTranslations('marketplace.loading.organization');

  return <RouteLoadingState variant="centered" label={t('label')} description={t('description')} />;
}
