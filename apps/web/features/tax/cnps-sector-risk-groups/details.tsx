'use client';

import { HugeiconsIcon } from '@hugeicons/react';
import { PencilEdit01Icon, Settings02Icon } from '@hugeicons/core-free-icons';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@workspace/ui/components/button';

import { DetailActionBar } from '@/components/common/detail-action-bar';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { DateDisplay } from '@/components/common/date-display';
import { useCnpsSectorRiskGroups } from '@/features/tax/hooks';

import { getCnpsRateTranslationKey } from './presentation';

/** Displays one Cameroon CNPS sector in the shared resource overlay. */
export function CnpsSectorRiskGroupDetails({
  id,
  onEdit,
}: ResourceDetailsProps): React.JSX.Element {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const locale = useLocale();
  const query = useCnpsSectorRiskGroups('CM');
  const record = query.data?.items.find((item) => item.id === id);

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

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-6">
      <header className="bg-muted/30 flex min-w-0 items-center gap-4 rounded-xl p-4">
        <div className="bg-primary/10 text-primary flex size-14 shrink-0 items-center justify-center rounded-full">
          <HugeiconsIcon icon={Settings02Icon} className="size-6" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {t('singular')}
          </p>
          <h2 className="wrap-break-word text-xl font-semibold">{record.sectorLabel}</h2>
          <code className="text-muted-foreground mt-1 block truncate font-mono text-sm">
            {record.sectorCode}
          </code>
        </div>
      </header>

      <DetailFieldSet title={t('detail.sections.sector')}>
        <dl className="grid gap-4">
          <DetailField label={t('table.sectorCode')} mono value={record.sectorCode} />
          <DetailField label={t('table.sectorLabel')} value={record.sectorLabel} />
          <DetailField label={t('table.riskGroup')} value={t(`riskGroups.${record.riskGroup}`)} />
          <DetailField
            label={t('table.atRate')}
            value={t(`rates.${getCnpsRateTranslationKey(record.atRate)}`)}
          />
          <DetailField label={t('table.createdAt')}>
            <DateDisplay value={record.createdAt} locale={locale} variant="long" />
          </DetailField>
        </dl>
      </DetailFieldSet>

      {onEdit && (
        <DetailActionBar>
          <Button type="button" onClick={() => onEdit()} className="gap-2">
            <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
            {t('actions.edit')}
          </Button>
        </DetailActionBar>
      )}
    </div>
  );
}
