'use client';

/**
 * Liste les schémas nationaux d’identification associés au pays courant.
 * Le filtre pays est toujours imposé par la route afin de conserver le
 * contexte parent pendant la recherche et la pagination.
 */

import * as React from 'react';
import { keepPreviousData } from '@tanstack/react-query';
import { IdIcon } from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';
import { notFound } from 'next/navigation';

import { ErrorState } from '@/components/common/error-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { PageLoading } from '@/components/layout/page-loading';
import { IdentifierSchemesTable } from '@/features/reference/identifier-schemes/table/table';
import type { IdentifierSchemesTableQuery } from '@/features/reference/identifier-schemes/table/types';
import { useCountry, useIdentifierSchemes } from '@/features/reference/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';

/** Route d’administration des schémas d’identifiant d’un pays. */
export default function CountryIdentifierSchemesPage({
  params,
}: {
  params: Promise<{ countryCode: string }>;
}): React.JSX.Element {
  const { countryCode } = React.use(params);
  if (!/^[A-Z]{2}$/.test(countryCode)) notFound();

  const t = useTranslations('navigation.sidebar.referenceResources.identifierSchemes');
  const tPage = useTranslations('admin.reference.identifierSchemes.page');
  const tActions = useTranslations('admin.reference.identifierSchemes.actions');
  const country = useCountry(countryCode);
  const [filters, setFilters] = React.useState<IdentifierSchemesTableQuery>({ limit: 50 });
  const query: IdentifierSchemesTableQuery = { ...filters, countryCode };
  const list = useIdentifierSchemes(query, { placeholderData: keepPreviousData });
  const rows = list.data?.items ?? [];

  const retry = React.useCallback(() => {
    void Promise.all([country.refetch(), list.refetch()]);
  }, [country, list]);

  if (country.isPending && !country.data) {
    return <PageLoading label={tPage('loadingSchemes')} />;
  }

  if (country.isError || list.isError) {
    return (
      <PageContainer as="main" size="wide">
        <ErrorState
          error={country.error ?? list.error}
          onRetry={retry}
          isPending={country.isFetching || list.isFetching}
          retryLabel={tActions('retry')}
        />
      </PageContainer>
    );
  }

  if (!country.data || (list.isPending && !list.data)) {
    return <PageLoading label={tPage('loadingSchemes')} />;
  }

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={country.data.nameFr}
        eyebrowIcon={IdIcon}
        title={t('title')}
        description={t('description')}
        badges={[{ label: country.data.code }]}
        className="mb-6"
      />
      <IdentifierSchemesTable
        data={rows}
        query={query}
        nextCursor={list.data?.nextCursor ?? null}
        isLoading={list.isFetching}
        showCountryFilter={false}
        onQueryChange={(nextQuery) => setFilters({ ...nextQuery, countryCode })}
        onRowClick={(scheme) => setOverlayTarget({ mode: 'view', id: scheme.code })}
        actions={{
          onViewDetails: (scheme) => setOverlayTarget({ mode: 'view', id: scheme.code }),
        }}
        skeletonRows={8}
      />
    </PageContainer>
  );
}
