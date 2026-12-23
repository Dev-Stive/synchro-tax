'use client';

import { useState } from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { RefreshIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { PlatformTaxCalculatorsControllerListQuery } from '@workspace/contracts';
import { Button } from '@workspace/ui/components/button';

import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { TaxCalculatorsTable } from '@/features/tax/calculators/table/table';
import { useTaxCalculators } from '@/features/tax/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';

const INITIAL_QUERY: PlatformTaxCalculatorsControllerListQuery = { limit: 50 };

/** Renders the cursor-paginated, read-only platform calculator catalog. */
export default function TaxCalculatorsPage() {
  const t = useTranslations('admin.tax.calculators');
  const [query, setQuery] = useState(INITIAL_QUERY);
  const calculatorsQuery = useTaxCalculators(query, { placeholderData: keepPreviousData });
  const data = calculatorsQuery.data?.items ?? [];
  const nextCursor = calculatorsQuery.data?.nextCursor ?? null;
  const onView = (code: string) => setOverlayTarget({ mode: 'view', id: code });

  if (calculatorsQuery.isPending && !calculatorsQuery.data) {
    return <LoadingState variant="centered" label={t('list.loading')} />;
  }
  if (calculatorsQuery.isError && !calculatorsQuery.data) {
    return (
      <PageContainer as="main" size="wide">
        <ErrorState
          error={calculatorsQuery.error}
          onRetry={() => void calculatorsQuery.refetch()}
          isPending={calculatorsQuery.isFetching}
          retryLabel={t('actions.retry')}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        title={t('page.title')}
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={Settings02Icon}
        description={t('page.description')}
        className="mb-6"
        badges={
          calculatorsQuery.data
            ? [{ label: t('page.count', { count: calculatorsQuery.data.total }) }]
            : []
        }
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-10 gap-2"
            onClick={() => void calculatorsQuery.refetch()}
            disabled={calculatorsQuery.isFetching}
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              className={calculatorsQuery.isFetching ? 'size-4 motion-safe:animate-spin' : 'size-4'}
              aria-hidden
            />
            {calculatorsQuery.isFetching ? t('actions.refreshing') : t('actions.refresh')}
          </Button>
        }
      />

      {calculatorsQuery.isError && (
        <ErrorState
          error={calculatorsQuery.error}
          retryable={false}
          variant="inline"
          className="mb-4"
        />
      )}
      <TaxCalculatorsTable
        data={data}
        query={query}
        nextCursor={nextCursor}
        isLoading={calculatorsQuery.isFetching}
        onQueryChange={setQuery}
        actions={{ onView }}
      />
    </PageContainer>
  );
}
