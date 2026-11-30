'use client';

/**
 * État de chargement de la route des catégories comptables plateforme.
 * Next.js l'affiche pendant la navigation ou le chargement de la route.
 */

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { RouteLoadingState } from '@/components/layout/route-loading-state';

/** Présente un chargement cohérent avec les autres pages du référentiel. */
export default function AccountingCategoriesLoading(): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  return (
    <RouteLoadingState
      variant="centered"
      label={t('page.loading')}
      description={t('page.description')}
    />
  );
}
