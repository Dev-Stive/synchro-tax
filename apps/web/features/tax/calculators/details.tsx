'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { DateDisplay } from '@/components/common/date-display';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { ErrorState } from '@/components/common/error-state';
import { toJsonPreviewValue } from '@/components/common/json-value-preview';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { useTaxCalculator } from '@/features/tax/hooks';

import { TaxJsonValuePreview } from '../tax-json-value-preview';
import {
  isTaxCalculatorCode,
  TAX_CALCULATOR_DESCRIPTION_KEYS,
  TAX_CALCULATOR_NAME_KEYS,
} from './presentation';

/** Presents metadata, usage and engine configuration for a calculator. */
export function TaxCalculatorDetails({ id }: ResourceDetailsProps) {
  const t = useTranslations('admin.tax.calculators');
  const locale = useLocale();
  const query = useTaxCalculator(id);
  const record = query.data;

  if (query.isPending) {
    return <LoadingState variant="centered" label={t('detail.loading')} />;
  }
  if (query.isError || !record) {
    return (
      <ErrorState
        error={query.error ?? t('detail.notFound')}
        title={t('detail.notFound')}
        onRetry={() => void query.refetch()}
        isPending={query.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  const code = isTaxCalculatorCode(record.code) ? record.code : null;
  const config = toJsonPreviewValue(record.config);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-6">
      <header className="bg-muted/30 flex min-w-0 items-center gap-3 rounded-xl p-4">
        <span className="bg-primary/10 text-primary flex size-12 shrink-0 items-center justify-center rounded-sm">
          <HugeiconsIcon icon={Settings02Icon} className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {t('singular')}
          </p>
          <h2 className="wrap-break-word text-xl font-semibold">
            {code ? t(TAX_CALCULATOR_NAME_KEYS[code]) : record.name}
          </h2>
          <code className="text-muted-foreground mt-1 block font-mono text-sm">{record.code}</code>
        </div>
      </header>

      <DetailFieldSet title={t('detail.sections.metadata')}>
        <dl className="space-y-4">
          <DetailField label={t('table.kind')}>{t(`kinds.${record.kind}`)}</DetailField>
          <DetailField label={t('table.rulesCount')}>
            {t('list.rulesCount', { count: record.rulesCount })}
          </DetailField>
          <DetailField label={t('table.createdAt')}>
            <DateDisplay value={record.createdAt} locale={locale} />
          </DetailField>
          <DetailField label={t('table.description')}>
            {code
              ? t(TAX_CALCULATOR_DESCRIPTION_KEYS[code])
              : (record.description ?? t('values.notSpecified'))}
          </DetailField>
        </dl>
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.configuration')}>
        <TaxJsonValuePreview label={t('detail.sections.configuration')} value={config} />
      </DetailFieldSet>
    </div>
  );
}

TaxCalculatorDetails.displayName = 'TaxCalculatorDetails';
