'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { EyeIcon, Menu01Icon, Tag01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { Badge } from '@workspace/ui/components/badge';

import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import { getCapabilityCategoryPresentation } from '../presentation';
import type { CapabilityType, CapabilityTypeColumnId, CapabilityTypeTableActions } from './types';

export function useCapabilityTypeColumns(
  actions: CapabilityTypeTableActions,
): ColumnDef<CapabilityType>[] {
  const t = useTranslations('integrations.capabilityTypes');
  const tableT = useTranslations('integrations.capabilityTypes.table');

  return [
    {
      accessorKey: 'code',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.code')} icon={Tag01Icon} />
      ),
      filterFn: (row, _columnId, filterValue) => {
        const search = String(filterValue ?? '')
          .trim()
          .toLocaleLowerCase();
        if (!search) return true;
        return `${row.original.code} ${row.original.description}`
          .toLocaleLowerCase()
          .includes(search);
      },
      cell: ({ row }) => (
        <code className="block max-w-52 truncate font-mono text-sm">{row.original.code}</code>
      ),
      enableSorting: true,
      size: 180,
    },
    {
      accessorKey: 'category',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableT('columns.category')}
          icon={Menu01Icon}
        />
      ),
      cell: ({ row }) => {
        const presentation = getCapabilityCategoryPresentation(row.original.category);
        return (
          <Badge
            variant="outline"
            className={`gap-1.5 whitespace-nowrap rounded-full ${presentation.badgeClassName}`}
          >
            <HugeiconsIcon icon={presentation.icon} className="size-3.5" aria-hidden />
            {row.original.category}
          </Badge>
        );
      },
      enableSorting: true,
      size: 150,
    },
    {
      accessorKey: 'description',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableT('columns.description')}
          icon={Menu01Icon}
        />
      ),
      cell: ({ row }) => (
        <span className="line-clamp-2 max-w-xl text-sm">{row.original.description}</span>
      ),
      enableSorting: true,
      size: 420,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">{tableT('columns.actions')}</span>,
      cell: ({ row }) => (
        <DataTableRowActions
          row={row.original}
          actions={{
            customActions: [
              {
                label: t('actions.view'),
                icon: <HugeiconsIcon icon={EyeIcon} className="size-4" aria-hidden />,
                onClick: actions.onViewDetails,
              },
            ],
          }}
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 52,
    },
  ];
}

export function getCapabilityTypeInitialColumnVisibility(
  hiddenColumns: readonly CapabilityTypeColumnId[] = [],
): Record<string, boolean> {
  const visibility: Record<string, boolean> = {};
  for (const columnId of hiddenColumns) visibility[columnId] = false;
  return visibility;
}
