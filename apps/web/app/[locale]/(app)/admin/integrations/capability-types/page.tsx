'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckmarkCircle02Icon, RefreshIcon, Tag01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { CapabilityTypesControllerListResponse } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { integrationApi } from '@/features/integrations/api';
import { CapabilityTypesTable } from '@/features/integrations/capability-types/table/table';
import { integrationsKeys } from '@/lib/state/query-keys';
import { setOverlayTarget } from '@/lib/constants/routes';

type CapabilityType = CapabilityTypesControllerListResponse['items'][number];

/**
 * Récupère toutes les pages du catalogue en lecture seule afin de permettre
 * le filtrage local par catégorie sur l'ensemble des types disponibles.
 */
async function fetchAllCapabilityTypes(): Promise<CapabilityType[]> {
  const items: CapabilityType[] = [];
  let cursor: string | undefined;

  do {
    const page = await integrationApi.capabilityTypes.list({
      limit: 100,
      ...(cursor ? { cursor } : {}),
    });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);

  return items;
}

/** Page de consultation du référentiel global des types de capacité. */
export default function IntegrationCapabilityTypesPage() {
  const t = useTranslations('integrations.capabilityTypes');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const query = useQuery({
    queryKey: [...integrationsKeys.platform.capabilityTypes.list({ limit: 100 }), 'all'],
    queryFn: fetchAllCapabilityTypes,
  });
  const items = useMemo(
    () => [...(query.data ?? [])].sort((a, b) => a.code.localeCompare(b.code)),
    [query.data],
  );
  const visibleCount = selectedCategory
    ? items.filter((item) => item.category === selectedCategory).length
    : items.length;

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={Tag01Icon}
        title={t('page.title')}
        description={t('page.description')}
        badges={[
          ...(!query.isPending && !query.error
            ? [
                {
                  label: t('page.count', { count: items.length }),
                  icon: CheckmarkCircle02Icon,
                },
              ]
            : []),
        ]}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            aria-label={t(query.isFetching ? 'actions.refreshing' : 'actions.refresh')}
            className="h-10 w-10 justify-center p-0 sm:w-auto sm:gap-2 sm:px-4"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              className={query.isFetching ? 'size-4 animate-spin' : 'size-4'}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {t(query.isFetching ? 'actions.refreshing' : 'actions.refresh')}
            </span>
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t('list.title')}</h2>
        {!query.isPending && !query.error && (
          <Badge variant="outline">{t('list.count', { count: visibleCount })}</Badge>
        )}
      </div>

      {query.error ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          isPending={query.isFetching}
          retryLabel={t('actions.retry')}
          variant="inline"
        />
      ) : query.isPending ? (
        <LoadingState
          variant="centered"
          label={t('page.loading')}
          description={t('page.loadingDescription')}
        />
      ) : (
        <CapabilityTypesTable
          data={items}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          isLoading={query.isFetching}
          actions={{
            onViewDetails: (capabilityType) =>
              setOverlayTarget({
                mode: 'foreign-view',
                resource: 'integrations.capabilityTypes',
                id: capabilityType.code,
              }),
          }}
          onRowClick={(capabilityType) =>
            setOverlayTarget({
              mode: 'foreign-view',
              resource: 'integrations.capabilityTypes',
              id: capabilityType.code,
            })
          }
        />
      )}
    </PageContainer>
  );
}
