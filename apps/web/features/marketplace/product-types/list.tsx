'use client';

/**
 * Liste administrative du référentiel global des types de produits.
 *
 * Responsabilités :
 *   - charger séparément les types actifs et désactivés pour administrer tout
 *     le référentiel, et non uniquement les types actuellement publiés ;
 *   - appliquer la recherche côté API en vue cartes; la vue tableau charge
 *     le référentiel complet et gère sa recherche localement ;
 *   - conserver l'ordre métier (`sortOrder`, puis libellé) ;
 *   - présenter le statut, le scope et le nombre de définitions associées ;
 *   - ouvrir la fiche et la configuration des attributs dans l'overlay
 *     partagé en utilisant le code stable comme identifiant.
 *
 * Dépend de :
 *   - `useProductTypes` et `ProductTypesControllerListQuery` pour les listes ;
 *   - `overlayPath` et les routes admin pour l'URL de fiche ;
 *   - `ProductTypesTable` pour la recherche, les filtres et la pagination
 *     propres au tableau;
 *   - les composants communs de chargement, erreur et liste vide.
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/admin/marketplace/product-types/page.tsx`.
 */

import { useMemo, useState } from 'react';
import {
  Add01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Image01Icon,
  Menu01Icon,
  PencilEdit01Icon,
  RefreshIcon,
  Search01Icon,
  Tag01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { ProductTypesControllerListQuery } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';

import { EmptyState } from '@/components/common/empty-state';
import { ErrorState } from '@/components/common/error-state';
import { Icon } from '@/components/common/icon';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import { Link } from '@/i18n/navigation';
import { adminPaths, overlayPath, setOverlayTarget } from '@/lib/constants/routes';
import { useProductTypes } from '@/features/marketplace/hooks';
import { ProductTypesTable } from '@/features/marketplace/product-types/table/table';

type ProductTypeView = 'cards' | 'table';

/**
 * Présente les types globaux, leur portée et l'état de configuration des
 * attributs suggérés.
 *
 * @returns Liste filtrable avec les états de chargement, erreur et vide.
 */
export function ProductTypesList() {
  const t = useTranslations('marketplace.productTypes');
  const tablesT = useTranslations('tables');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ProductTypeView>('cards');
  const cardsSearch = view === 'cards' ? search.trim() : '';
  const baseQuery = useMemo<ProductTypesControllerListQuery>(
    () => ({ limit: 100, ...(cardsSearch ? { search: cardsSearch } : {}) }),
    [cardsSearch],
  );
  const activeTypes = useProductTypes({ ...baseQuery, isActive: 'true' });
  const inactiveTypes = useProductTypes({ ...baseQuery, isActive: 'false' });

  const isPending = activeTypes.isPending || inactiveTypes.isPending;
  const error = activeTypes.error ?? inactiveTypes.error;
  const isRefreshing = activeTypes.isFetching || inactiveTypes.isFetching;
  const items = useMemo(
    () =>
      [...(activeTypes.data?.items ?? []), ...(inactiveTypes.data?.items ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label),
      ),
    [activeTypes.data?.items, inactiveTypes.data?.items],
  );

  return (
    <PageContainer size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={Tag01Icon}
        title={t('page.title')}
        description={t('page.description')}
        badges={[
          { label: t('page.globalBadge') },
          ...(!isPending && !error
            ? [
                {
                  label: t('page.activeCount', {
                    count: activeTypes.data?.total ?? 0,
                  }),
                  icon: CheckmarkCircle02Icon,
                },
              ]
            : []),
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void Promise.all([activeTypes.refetch(), inactiveTypes.refetch()]);
              }}
              disabled={isRefreshing}
              className="h-10 gap-2 px-4"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                className={isRefreshing ? 'size-4 animate-spin' : 'size-4'}
                aria-hidden="true"
              />
              {t(isRefreshing ? 'actions.refreshing' : 'actions.refresh')}
            </Button>
            <div
              className="border-border flex items-center rounded-lg border"
              role="group"
              aria-label={t('actions.viewMode')}
            >
              <Button
                type="button"
                variant={view === 'cards' ? 'secondary' : 'ghost'}
                className="h-9 min-w-10 px-2"
                aria-pressed={view === 'cards'}
                aria-label={t('actions.cardsView')}
                onClick={() => setView('cards')}
              >
                <HugeiconsIcon icon={Image01Icon} className="size-4" aria-hidden />
              </Button>
              <Button
                type="button"
                variant={view === 'table' ? 'secondary' : 'ghost'}
                className="h-9 min-w-10 px-2"
                aria-pressed={view === 'table'}
                aria-label={t('actions.tableView')}
                onClick={() => setView('table')}
              >
                <HugeiconsIcon icon={Menu01Icon} className="size-4" aria-hidden />
              </Button>
            </div>
            <Button
              render={
                <Link
                  href={overlayPath(adminPaths.marketplaceProductTypes, {
                    mode: 'create',
                  })}
                />
              }
              className="h-10 gap-2 px-4"
            >
              <HugeiconsIcon icon={Add01Icon} className="size-4" aria-hidden="true" />
              {t('actions.create')}
            </Button>
          </div>
        }
      />

      {view === 'cards' && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full min-w-0 flex-1 sm:max-w-lg">
            <HugeiconsIcon
              icon={Search01Icon}
              className="text-muted-foreground absolute left-1 top-1/2 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('page.searchPlaceholder')}
              aria-label={t('page.searchPlaceholder')}
              className="border-input focus-visible:border-primary h-10 w-full rounded-none border-x-0 border-b border-t-0 bg-transparent pl-8 pr-9 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            {search && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={tablesT('clearSearch')}
                className="absolute right-0 top-1 h-8 w-8 rounded-full"
                onClick={() => setSearch('')}
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
          {!isPending && !error && (
            <p className="text-muted-foreground text-sm">
              {t('page.count', { count: items.length })}
            </p>
          )}
        </div>
      )}

      {isPending ? (
        <RouteLoadingState
          variant="centered"
          label={t('page.loading')}
          description={t('page.loadingDescription')}
        />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void activeTypes.refetch();
            void inactiveTypes.refetch();
          }}
          isPending={activeTypes.isFetching || inactiveTypes.isFetching}
          retryLabel={t('actions.retry')}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Tag01Icon}
          title={t(cardsSearch ? 'empty.searchTitle' : 'empty.title')}
          description={t(cardsSearch ? 'empty.searchDescription' : 'empty.description')}
        />
      ) : view === 'table' ? (
        <ProductTypesTable
          data={items}
          isLoading={isRefreshing}
          actions={{
            onViewDetails: (code) => setOverlayTarget({ mode: 'view', id: code }),
            onEdit: (code) => setOverlayTarget({ mode: 'edit', id: code }),
          }}
          onRowClick={(productType) => setOverlayTarget({ mode: 'view', id: productType.code })}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((productType) => {
            return (
              <article key={productType.code} className="group relative">
                <Link
                  href={overlayPath(adminPaths.marketplaceProductTypes, {
                    mode: 'view',
                    id: productType.code,
                  })}
                  className="border-border/70 bg-card/60 hover:border-primary/40 hover:bg-card focus-visible:ring-ring group flex min-h-44 flex-col rounded-xl border p-5 transition-colors focus-visible:outline-none focus-visible:ring-2"
                >
                  <div className="flex items-start justify-between gap-3 pr-10">
                    <div className="bg-primary/10 text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                      <Icon name={productType.iconName ?? 'tag'} size={20} />
                    </div>
                    <Badge variant={productType.isActive ? 'default' : 'secondary'}>
                      {t(productType.isActive ? 'status.active' : 'status.inactive')}
                    </Badge>
                  </div>
                  <div className="mt-4 flex-1">
                    <h2 className="text-foreground font-semibold">{productType.label}</h2>
                    <p className="text-muted-foreground mt-1 font-mono text-xs">
                      {productType.code}
                    </p>
                  </div>
                  <div className="text-muted-foreground mt-4 flex items-center justify-between gap-3 text-sm">
                    <Badge variant="outline" className="gap-1.5 rounded-full">
                      <HugeiconsIcon icon={Tag01Icon} className="size-3.5" aria-hidden />
                      {t(`scopes.${productType.scope}`)}
                    </Badge>
                    <span className="inline-flex items-center gap-1">
                      <HugeiconsIcon icon={Tag01Icon} className="size-4" aria-hidden />
                      {t('page.attributeCount', {
                        count: productType.attributeDefinitionCount,
                      })}
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  aria-label={t('actions.edit')}
                  title={t('actions.edit')}
                  className="absolute right-3 top-3 z-10 size-8 opacity-0 transition-opacity focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100"
                  onClick={() => setOverlayTarget({ mode: 'edit', id: productType.code })}
                >
                  <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
                </Button>
              </article>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
