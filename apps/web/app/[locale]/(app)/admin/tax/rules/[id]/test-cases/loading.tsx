'use client';

import { useTranslations } from 'next-intl';

import { LoadingState } from '@/components/layout/loading-state';

/** Loading state for the nested rule test-case catalog. */
export default function RuleTestCasesLoading() {
  const t = useTranslations('admin.tax.ruleTestCases.page');

  return (
    <LoadingState variant="centered" label={t('loading')} description={t('loadingDescription')} />
  );
}
