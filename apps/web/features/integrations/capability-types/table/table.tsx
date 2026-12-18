'use client';

import { useMemo, type JSX } from 'react';
import { Tag01Icon } from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { FacetedFilterConfig } from '@/components/tables/types';
import { getCapabilityCategoryPresentation } from '../presentation';
import { getCapabilityTypeInitialColumnVisibility, useCapabilityTypeColumns } from './columns';
import type { CapabilityTypesTableProps } from './types';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export function CapabilityTypesTable({
  data,
  actions,
  selectedCategory,
  onCategoryChange,
  isLoading = false,
  hiddenColumns = [],
  className,
  enablePagination = true,
  enableToolbar = true,
  defaultPageSize = 10,
  pageSizeOptions = [...PAGE_SIZE_OPTIONS],
  skeletonRows = 8,
  onRowClick,
  searchPlaceholder,
  ...dataTableProps
}: CapabilityTypesTableProps): JSX.Element {
  const tableT = useTranslations('integrations.capabilityTypes.table');
  const columns = useCapabilityTypeColumns(actions);
  const categories = useMemo(
    () => [...new Set(data.map((item) => item.category))].sort((a, b) => a.localeCompare(b)),
    [data],
  );
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of data) counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    return counts;
  }, [data]);
  const tableData = selectedCategory
    ? data.filter((item) => item.category === selectedCategory)
    : data;
  const facetedFilters = useMemo<FacetedFilterConfig[]>(
    () => [
      {
        columnId: 'category',
        title: tableT('filters.category'),
        singleSelect: true,
        options: categories.map((category) => ({
          value: category,
          label: `${category} (${categoryCounts.get(category) ?? 0})`,
          icon: getCapabilityCategoryPresentation(category).icon,
          badgeClassName: getCapabilityCategoryPresentation(category).badgeClassName,
        })),
      },
    ],
    [categories, categoryCounts, tableT],
  );

  return (
    <DataTable
      {...dataTableProps}
      columns={columns}
      data={tableData}
      className={className}
      emptyIcon={Tag01Icon}
      emptyTitle={tableT('emptyTitle')}
      emptyDescription={tableT('emptyDescription')}
      isLoading={isLoading}
      skeletonRows={skeletonRows}
      enableRowSelection={false}
      enablePagination={enablePagination}
      enableToolbar={enableToolbar}
      facetedFilters={facetedFilters}
      externalFilters={{ category: selectedCategory ? [selectedCategory] : [] }}
      disableLocalFilters
      onFiltersChange={(filters) => onCategoryChange(filters.category?.[0] ?? null)}
      searchColumn="code"
      searchPlaceholder={searchPlaceholder ?? tableT('searchPlaceholder')}
      defaultPageSize={defaultPageSize}
      pageSizeOptions={pageSizeOptions}
      onRowClick={onRowClick}
      getRowId={(row) => row.code}
      initialColumnVisibility={getCapabilityTypeInitialColumnVisibility(hiddenColumns)}
    />
  );
}

CapabilityTypesTable.displayName = 'CapabilityTypesTable';
