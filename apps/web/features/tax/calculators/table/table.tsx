'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings02Icon } from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { CursorState } from '@/components/tables/types';
import { useDebounce } from '@/hooks/use-debounce';

import { isTaxCalculatorKind, TAX_CALCULATOR_KINDS } from '../presentation';
import { useTaxCalculatorColumns } from './columns';
import type { TaxCalculatorsTableProps } from './types';

const PAGE_LIMIT_OPTIONS = [10, 25, 50, 100, 200];
const SEARCH_DEBOUNCE_MS = 350;

function getFilterKey(query: TaxCalculatorsTableProps['query']): string {
  return JSON.stringify([query.q ?? '', query.kind ?? '', query.limit ?? 50]);
}

/** Server-paginated table of the read-only calculator catalog. */
export function TaxCalculatorsTable({
  data,
  query,
  nextCursor,
  isLoading,
  onQueryChange,
  actions,
}: TaxCalculatorsTableProps) {
  const t = useTranslations('admin.tax.calculators');
  const columns = useTaxCalculatorColumns(actions);
  const [searchValue, setSearchValue] = useState(query.q ?? '');
  const debouncedSearch = useDebounce(searchValue, SEARCH_DEBOUNCE_MS);
  const queryRef = useRef(query);

  useEffect(() => {
    queryRef.current = query;
  }, [query]);

  const filterKey = getFilterKey(query);
  const [cursorState, setCursorState] = useState<CursorState>({
    filterKey,
    pageIndex: 0,
    cursors: [query.cursor],
  });
  const activeCursorState = useMemo(
    () =>
      cursorState.filterKey === filterKey
        ? cursorState
        : { filterKey, pageIndex: 0, cursors: [undefined] },
    [cursorState, filterKey],
  );
  const emitQueryChange = useCallback(
    (changes: Partial<TaxCalculatorsTableProps['query']>) => {
      const next = { ...queryRef.current, ...changes, cursor: undefined };
      queryRef.current = next;
      setCursorState({ filterKey: getFilterKey(next), pageIndex: 0, cursors: [undefined] });
      onQueryChange(next);
    },
    [onQueryChange],
  );

  useEffect(() => {
    const q = debouncedSearch.trim();
    if (q === (query.q ?? '')) return;
    emitQueryChange({ q: q || undefined });
  }, [debouncedSearch, emitQueryChange, query.q]);

  const handlePageChange = useCallback(
    (pageIndex: number) => {
      if (
        pageIndex < 0 ||
        pageIndex > activeCursorState.pageIndex + 1 ||
        (pageIndex > activeCursorState.pageIndex && !nextCursor)
      ) {
        return;
      }

      const cursors = [...activeCursorState.cursors];
      if (pageIndex > activeCursorState.pageIndex && nextCursor) cursors[pageIndex] = nextCursor;
      const next = { ...queryRef.current, cursor: cursors[pageIndex] };
      queryRef.current = next;
      setCursorState({ filterKey, pageIndex, cursors });
      onQueryChange(next);
    },
    [activeCursorState, filterKey, nextCursor, onQueryChange],
  );

  const handleFiltersChange = (filters: Record<string, string[]>) => {
    const kind = filters.kind?.[0];
    emitQueryChange({
      kind: kind !== undefined && isTaxCalculatorKind(kind) ? kind : undefined,
    });
  };

  const resetFilters = () => {
    setSearchValue('');
    emitQueryChange({ q: undefined, kind: undefined });
  };

  const kindOptions = TAX_CALCULATOR_KINDS.map((kind) => ({
    value: kind,
    label: t(`kinds.${kind}`),
    icon: Settings02Icon,
  }));
  const externalFilters = useMemo(() => ({ kind: query.kind ? [query.kind] : [] }), [query.kind]);
  const pageSize = query.limit ?? 50;
  const pageSizeOptions = PAGE_LIMIT_OPTIONS.includes(pageSize)
    ? PAGE_LIMIT_OPTIONS
    : [...PAGE_LIMIT_OPTIONS, pageSize].sort((left, right) => left - right);
  const hasFilters = Boolean(query.q || query.kind);

  return (
    <DataTable
      data={data}
      columns={columns}
      emptyTitle={hasFilters ? t('list.emptySearchTitle') : t('list.emptyTitle')}
      emptyDescription={hasFilters ? t('list.emptySearchDescription') : t('list.emptyDescription')}
      emptyIcon={Settings02Icon}
      canCreate={false}
      enableRowSelection={false}
      enablePagination
      manualPagination
      paginationMode="cursor"
      pageSizeOptions={pageSizeOptions}
      pageIndex={activeCursorState.pageIndex}
      pageSize={pageSize}
      hasNextPage={Boolean(nextCursor)}
      paginationLoading={isLoading}
      pageSizeLabel={t('pagination.limit')}
      pageLabel={t('pagination.page', { current: activeCursorState.pageIndex + 1 })}
      onPageChange={handlePageChange}
      onPageSizeChange={(limit) => emitQueryChange({ limit })}
      isLoading={isLoading}
      skeletonRows={8}
      searchColumn="searchText"
      searchPlaceholder={t('list.search')}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      disableLocalSearch
      facetedFilters={[{ columnId: 'kind', title: t('table.kind'), options: kindOptions }]}
      externalFilters={externalFilters}
      onFiltersChange={handleFiltersChange}
      disableLocalFilters
      onResetFilters={resetFilters}
      initialColumnVisibility={{ searchText: false }}
      onRowClick={(record) => actions.onView(record.code)}
    />
  );
}
