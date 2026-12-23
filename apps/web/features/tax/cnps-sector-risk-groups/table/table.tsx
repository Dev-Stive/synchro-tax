'use client';

import { useMemo, useState } from 'react';
import { EyeIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';
import type { FacetedFilterConfig } from '@/components/tables/types';
import type { CustomRowAction } from '@/components/tables/types';

import { useCnpsSectorRiskGroupColumns } from './columns';
import type { CnpsSectorRiskGroup, CnpsSectorRiskGroupTableActions } from '../types';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const RISK_GROUPS = ['A', 'B', 'C'] as const;

/** Searchable and paginated CNPS sector table with a risk-group facet. */
export function CnpsSectorRiskGroupsTable({
  data,
  isLoading,
  actions,
  onCreate,
}: {
  data: CnpsSectorRiskGroup[];
  isLoading: boolean;
  actions: CnpsSectorRiskGroupTableActions;
  onCreate: () => void;
}) {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const columns = useCnpsSectorRiskGroupColumns();
  const [searchValue, setSearchValue] = useState('');
  const [riskGroup, setRiskGroup] = useState<string | undefined>();
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const externalFilters = useMemo(() => ({ riskGroup: riskGroup ? [riskGroup] : [] }), [riskGroup]);
  const filteredData = useMemo(() => {
    const search = searchValue.trim().toLocaleLowerCase();
    return data.filter((record) => {
      if (riskGroup && record.riskGroup !== riskGroup) return false;
      return (
        !search ||
        `${record.sectorCode} ${record.sectorLabel} ${record.riskGroup}`
          .toLocaleLowerCase()
          .includes(search)
      );
    });
  }, [data, riskGroup, searchValue]);
  const pageCount = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const pageData = filteredData.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  const facetedFilters = useMemo<FacetedFilterConfig[]>(
    () => [
      {
        columnId: 'riskGroup',
        title: t('table.riskGroup'),
        singleSelect: true,
        options: RISK_GROUPS.map((group) => ({
          value: group,
          label: t(`riskGroups.${group}`),
          icon: Settings02Icon,
        })),
      },
    ],
    [t],
  );
  const customActions: CustomRowAction<CnpsSectorRiskGroup>[] = [
    {
      label: t('actions.view'),
      icon: <HugeiconsIcon icon={EyeIcon} className="size-4" aria-hidden />,
      onClick: actions.onView,
    },
  ];
  const hasFilters = Boolean(searchValue.trim() || riskGroup);

  const handleFiltersChange = (filters: Record<string, string[]>) => {
    setRiskGroup(filters.riskGroup?.[0]);
    setPageIndex(0);
  };
  const resetFilters = () => {
    setRiskGroup(undefined);
    setSearchValue('');
    setPageIndex(0);
  };

  return (
    <DataTable
      data={pageData}
      columns={columns}
      tableContainerClassName="rounded-sm"
      emptyTitle={hasFilters ? t('table.emptySearchTitle') : t('table.emptyTitle')}
      emptyDescription={
        hasFilters ? t('table.emptySearchDescription') : t('table.emptyDescription')
      }
      emptyIcon={Settings02Icon}
      canCreate
      onCreateNew={onCreate}
      addButtonText={t('actions.create')}
      onAddClick={onCreate}
      enableRowSelection={false}
      enablePagination
      manualPagination
      paginationMode="pages"
      pageSizeOptions={PAGE_SIZE_OPTIONS}
      pageCount={pageCount}
      pageIndex={pageIndex}
      pageSize={pageSize}
      totalRows={filteredData.length}
      paginationLoading={isLoading}
      pageSizeLabel={t('pagination.limit')}
      pageLabel={t('pagination.page', { current: pageIndex + 1 })}
      onPageChange={setPageIndex}
      onPageSizeChange={(nextPageSize) => {
        setPageSize(nextPageSize);
        setPageIndex(0);
      }}
      isLoading={isLoading}
      skeletonRows={8}
      rowActions={{
        onEdit: actions.onEdit,
        onDelete: actions.onDelete,
        customActions,
      }}
      searchColumn="searchText"
      searchPlaceholder={t('table.searchPlaceholder')}
      searchValue={searchValue}
      onSearchChange={(value) => {
        setSearchValue(value);
        setPageIndex(0);
      }}
      disableLocalSearch
      facetedFilters={facetedFilters}
      externalFilters={externalFilters}
      onFiltersChange={handleFiltersChange}
      disableLocalFilters
      onResetFilters={resetFilters}
      onRowClick={actions.onView}
      initialColumnVisibility={{ searchText: false }}
    />
  );
}

CnpsSectorRiskGroupsTable.displayName = 'CnpsSectorRiskGroupsTable';
