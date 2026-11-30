'use client';

/**
 * @module accounting/accounting-categories/table/table
 * @description Tableau prop-driven des catégories comptables plateforme.
 *
 * Le parent conserve les résultats et la query serveur. Le tableau gère
 * uniquement la saisie de recherche, les facettes, le debounce et l'historique
 * des curseurs keyset; tout changement de filtre repart de la première page.
 *
 * Utilisé par la page `/admin/accounting/accounting-categories`.
 */

import * as React from 'react';
import {
  CalculatorIcon,
  Building03Icon,
  CheckmarkCircle02Icon,
  CancelCircleIcon,
} from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { CursorState, FacetedFilterConfig } from '@/components/tables/types';

import { useAccountingCategoryColumns } from './columns';
import type { AccountingCategoriesTableProps, AccountingCategoriesTableQuery } from './types.js';

const SEARCH_DEBOUNCE_MS = 350;
const PAGE_LIMIT_OPTIONS = [10, 25, 50, 100, 200] as const;

/**
 * Sérialise les filtres hors curseur afin de remettre la pagination à zéro
 * dès que la recherche, une facette ou la limite change.
 *
 * @param query Query contrôlée par le parent.
 * @returns Clé stable de l'ensemble de filtres courant.
 */
function getFilterKey(query: AccountingCategoriesTableQuery): string {
  return JSON.stringify([
    query.q ?? '',
    query.kind ?? '',
    query.scopeKind ?? '',
    query.organizationId ?? '',
    query.isActive ?? '',
    query.limit ?? 50,
  ]);
}

/**
 * Affiche la liste de catégories avec filtres distants et pagination keyset.
 *
 * @param props Résultats, query contrôlée et callbacks de navigation.
 * @returns Barre d'outils, lignes ou état vide et contrôles de pagination.
 */
export function AccountingCategoriesTable({
  data,
  query,
  nextCursor,
  isLoading = false,
  onQueryChange,
  actions,
  onCreateClick,
  onRowClick,
  skeletonRows = 8,
}: AccountingCategoriesTableProps): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  const [searchValue, setSearchValue] = React.useState(query.q ?? '');
  const queryRef = React.useRef(query);
  const filterKey = getFilterKey(query);
  const [cursorState, setCursorState] = React.useState<CursorState>({
    filterKey,
    pageIndex: 0,
    cursors: [query.cursor],
  });

  React.useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const activeCursorState = React.useMemo(
    () =>
      cursorState.filterKey === filterKey
        ? cursorState
        : { filterKey, pageIndex: 0, cursors: [undefined] },
    [cursorState, filterKey],
  );

  const emitQueryChange = React.useCallback(
    (patch: Partial<AccountingCategoriesTableQuery>) => {
      const nextQuery: AccountingCategoriesTableQuery = {
        ...queryRef.current,
        ...patch,
        cursor: undefined,
      };
      queryRef.current = nextQuery;
      setCursorState({
        filterKey: getFilterKey(nextQuery),
        pageIndex: 0,
        cursors: [undefined],
      });
      onQueryChange(nextQuery);
    },
    [onQueryChange],
  );

  React.useEffect(() => {
    const normalizedSearch = searchValue.trim();
    if (normalizedSearch === (query.q ?? '')) return;
    const timer = window.setTimeout(
      () => emitQueryChange({ q: normalizedSearch || undefined }),
      SEARCH_DEBOUNCE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [emitQueryChange, query.q, searchValue]);

  const columns = useAccountingCategoryColumns(actions);
  const externalFilters = React.useMemo(
    () => ({
      kind: query.kind ? [query.kind] : [],
      scope: query.scopeKind ? [query.scopeKind] : [],
      isActive: query.isActive ? [query.isActive] : [],
    }),
    [query.isActive, query.kind, query.scopeKind],
  );
  const facetedFilters: FacetedFilterConfig[] = React.useMemo(
    () => [
      {
        columnId: 'kind',
        title: t('filters.kind'),
        singleSelect: true,
        options: (['income', 'expense'] as const).map((kind) => ({
          value: kind,
          label: t(`kinds.${kind}`),
          icon: CalculatorIcon,
        })),
      },
      {
        columnId: 'scope',
        title: t('filters.scope'),
        singleSelect: true,
        options: (['system', 'organization'] as const).map((scope) => ({
          value: scope,
          label: t(`scopes.${scope}`),
          icon: Building03Icon,
        })),
      },
      {
        columnId: 'isActive',
        title: t('filters.isActive'),
        singleSelect: true,
        options: (['true', 'false'] as const).map((value) => ({
          value,
          label: t(`values.${value === 'true' ? 'enabled' : 'disabled'}`),
          icon: value === 'true' ? CheckmarkCircle02Icon : CancelCircleIcon,
        })),
      },
    ],
    [t],
  );

  const handleFiltersChange = React.useCallback(
    (filters: Record<string, string[]>) => {
      emitQueryChange({
        kind: filters.kind?.[0] as AccountingCategoriesTableQuery['kind'],
        scopeKind: filters.scope?.[0] as AccountingCategoriesTableQuery['scopeKind'],
        isActive: filters.isActive?.[0] as AccountingCategoriesTableQuery['isActive'],
      });
    },
    [emitQueryChange],
  );

  const handlePageChange = React.useCallback(
    (targetPageIndex: number) => {
      if (
        targetPageIndex < 0 ||
        targetPageIndex > activeCursorState.pageIndex + 1 ||
        (targetPageIndex > activeCursorState.pageIndex && !nextCursor)
      ) {
        return;
      }

      const cursors = [...activeCursorState.cursors];
      if (targetPageIndex > activeCursorState.pageIndex && nextCursor) {
        cursors[targetPageIndex] = nextCursor;
      }
      const nextQuery = {
        ...queryRef.current,
        cursor: cursors[targetPageIndex],
      };
      setCursorState({ filterKey, pageIndex: targetPageIndex, cursors });
      queryRef.current = nextQuery;
      onQueryChange(nextQuery);
    },
    [activeCursorState, filterKey, nextCursor, onQueryChange],
  );

  const currentLimit = query.limit ?? 50;
  const pageSizeOptions = ([...PAGE_LIMIT_OPTIONS] as number[]).includes(currentLimit)
    ? [...PAGE_LIMIT_OPTIONS]
    : [...PAGE_LIMIT_OPTIONS, currentLimit].sort((a, b) => a - b);
  const isSearchPending = searchValue.trim() !== (query.q ?? '');
  const isTableBusy = isLoading || isSearchPending;

  return (
    <DataTable
      data={data}
      columns={columns}
      emptyTitle={query.q ? t('table.emptySearchTitle') : t('table.emptyTitle')}
      emptyDescription={query.q ? t('table.emptySearchDescription') : t('table.emptyDescription')}
      emptyIcon={CalculatorIcon}
      createButtonText={onCreateClick ? t('actions.create') : undefined}
      onCreateNew={onCreateClick}
      addButtonText={onCreateClick ? t('actions.create') : undefined}
      onAddClick={onCreateClick}
      enableRowSelection={false}
      enablePagination
      manualPagination
      paginationMode="cursor"
      pageSizeOptions={pageSizeOptions}
      pageIndex={activeCursorState.pageIndex}
      pageSize={currentLimit}
      hasNextPage={Boolean(nextCursor)}
      paginationLoading={isTableBusy}
      pageSizeLabel={t('pagination.limit')}
      pageLabel={t('pagination.page', { current: activeCursorState.pageIndex + 1 })}
      onPageChange={handlePageChange}
      onPageSizeChange={(limit) => emitQueryChange({ limit })}
      isLoading={isTableBusy}
      skeletonRows={skeletonRows}
      facetedFilters={facetedFilters}
      searchColumn="label"
      searchPlaceholder={t('table.searchPlaceholder')}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      disableLocalSearch
      externalFilters={externalFilters}
      onFiltersChange={handleFiltersChange}
      disableLocalFilters
      onResetFilters={() => {
        setSearchValue('');
        emitQueryChange({
          q: undefined,
          kind: undefined,
          scopeKind: undefined,
          organizationId: undefined,
          isActive: undefined,
        });
      }}
      onRowClick={onRowClick}
    />
  );
}
