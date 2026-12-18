'use client';

import { PuzzleIcon } from '@hugeicons/core-free-icons';
import { useTranslations } from 'next-intl';

import { DataTable } from '@/components/tables/data-table';

import { useIntegrationCapabilityColumns } from './columns';
import type { IntegrationCapabilitiesTableProps } from './types';

const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

export function IntegrationCapabilitiesTable({
  data,
  actions,
  isLoading = false,
  onRowClick,
}: IntegrationCapabilitiesTableProps) {
  const t = useTranslations('integrations.capabilities.table');
  const columns = useIntegrationCapabilityColumns(actions);

  return (
    <DataTable
      columns={columns}
      data={data}
      emptyIcon={PuzzleIcon}
      emptyTitle={t('emptyTitle')}
      emptyDescription={t('emptyDescription')}
      isLoading={isLoading}
      skeletonRows={8}
      enableRowSelection={false}
      enablePagination
      enableToolbar
      searchColumn="capabilityCode"
      searchPlaceholder={t('searchPlaceholder')}
      defaultPageSize={10}
      pageSizeOptions={[...PAGE_SIZE_OPTIONS]}
      getRowId={(row) => row.id}
      onRowClick={onRowClick}
    />
  );
}

IntegrationCapabilitiesTable.displayName = 'IntegrationCapabilitiesTable';
