'use client';

/**
 * Catalogue plateforme des types de capacité.
 *
 * Cette page est la vue liste du référentiel en lecture seule. La fiche
 * s'ouvre dans `ResourceOverlay` depuis les actions ou le clic de ligne;
 * aucun segment `[code]` n'est requis pour consulter un type.
 *
 * Le curseur est piloté localement pour permettre un retour à la page
 * précédente sans inventer d'offset. Les erreurs de l'API restent visibles
 * et la table ne simule jamais de résultat.
 *
 * @module app/admin/integrations/capability-types/page
 */
import { useState } from 'react';
import { RefreshIcon, Tag01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { CapabilityTypesTable } from '@/features/integrations/capability-types/table/table';
import { useIntegrationCapabilityTypes } from '@/features/integrations/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';

const PAGE_SIZE = 100;

/** Affiche le catalogue, ses catégories et les fiches overlay des types. */
export default function IntegrationCapabilityTypesPage() {
  const t = useTranslations('integrations.capabilityTypes');
  const tablesT = useTranslations('tables');
  const [cursor, setCursor] = useState<string | undefined>();
  const [history, setHistory] = useState<Array<string | undefined>>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const query = useIntegrationCapabilityTypes({
    limit: PAGE_SIZE,
    ...(cursor ? { cursor } : {}),
  });
  const items = query.data?.items ?? [];

  const openDetails = (capabilityType: (typeof items)[number]) => {
    setOverlayTarget({
      mode: 'foreign-view',
      resource: 'integrations.capability-types',
      id: capabilityType.code,
    });
  };

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={Tag01Icon}
        title={t('page.title')}
        description={t('page.description')}
        badges={query.data ? [{ label: t('page.count', { count: items.length }) }] : undefined}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="h-10 gap-2"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              className={query.isFetching ? 'size-4 animate-spin' : 'size-4'}
              aria-hidden
            />
            {t(query.isFetching ? 'actions.refreshing' : 'actions.refresh')}
          </Button>
        }
      />

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{t('list.title')}</h2>
        {query.data && <Badge variant="outline">{t('list.count', { count: items.length })}</Badge>}
      </div>

      {query.isError ? (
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
          actions={{ onViewDetails: openDetails }}
          onRowClick={openDetails}
        />
      )}

      <nav className="mt-4 flex items-center justify-between" aria-label={t('page.title')}>
        <Button
          type="button"
          variant="outline"
          disabled={history.length === 0 || query.isFetching}
          onClick={() => {
            if (!history.length) return;
            setCursor(history[history.length - 1]);
            setHistory((previous) => previous.slice(0, -1));
            setSelectedCategory(null);
          }}
        >
          {tablesT('previousPage')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!query.data?.nextCursor || query.isFetching}
          onClick={() => {
            const nextCursor = query.data?.nextCursor;
            if (!nextCursor) return;
            setHistory((previous) => [...previous, cursor]);
            setCursor(nextCursor);
            setSelectedCategory(null);
          }}
        >
          {tablesT('nextPage')}
        </Button>
      </nav>
    </PageContainer>
  );
}
