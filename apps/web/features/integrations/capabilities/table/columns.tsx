'use client';

import type { ColumnDef } from '@tanstack/react-table';
import {
  Calendar03Icon,
  Delete02Icon,
  PencilEdit01Icon,
  PuzzleIcon,
  Timer02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { CapabilityResponse } from '@workspace/contracts';

import { DateDisplay } from '@/components/common/date-display';
import { Spinner } from '@/components/common/loading';
import { UnavailableValue } from '@/components/common/unavailable-value';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import {
  CapabilityEnabledBadge,
  CapabilityModeBadge,
} from '@/features/integrations/capabilities/columns';

import type { IntegrationCapabilitiesTableActions } from './types';

export function useIntegrationCapabilityColumns(
  actions: IntegrationCapabilitiesTableActions,
): ColumnDef<CapabilityResponse>[] {
  const t = useTranslations('integrations.capabilities');
  const tableT = useTranslations('integrations.capabilities.table');

  return [
    {
      accessorKey: 'capabilityCode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.type')} icon={PuzzleIcon} />
      ),
      cell: ({ row }) => (
        <div className="min-w-36">
          <span className="block truncate font-mono text-sm font-medium">
            {row.original.capabilityCode}
          </span>
          <span className="text-muted-foreground block truncate text-xs">
            {row.original.category}
          </span>
        </div>
      ),
      filterFn: (row, _columnId, value) => {
        const search = String(value ?? '')
          .trim()
          .toLocaleLowerCase();
        return `${row.original.capabilityCode} ${row.original.category} ${row.original.description}`
          .toLocaleLowerCase()
          .includes(search);
      },
      enableSorting: true,
      size: 190,
    },
    {
      accessorKey: 'providerCode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.provider')} />
      ),
      cell: ({ row }) =>
        row.original.providerCode ? (
          <code className="text-muted-foreground max-w-36 truncate font-mono text-xs">
            {row.original.providerCode}
          </code>
        ) : (
          <UnavailableValue label={tableT('globalProvider')} className="text-xs" />
        ),
      enableSorting: true,
      size: 150,
    },
    {
      accessorKey: 'connectionCode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.connection')} />
      ),
      cell: ({ row }) => (
        <div className="min-w-36">
          <code className="block max-w-44 truncate font-mono text-xs">
            {row.original.connectionCode}
          </code>
          <span className="text-muted-foreground block text-xs">
            {t(`environments.${row.original.connectionEnvironment}`)}
          </span>
        </div>
      ),
      enableSorting: true,
      size: 175,
    },
    {
      accessorKey: 'mode',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.mode')} icon={Timer02Icon} />
      ),
      cell: ({ row }) => <CapabilityModeBadge mode={row.original.mode} />,
      filterFn: (row, columnId, value) =>
        !value || value === 'all' || row.getValue(columnId) === value,
      enableSorting: true,
      size: 130,
    },
    {
      accessorKey: 'isEnabled',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.status')} />
      ),
      cell: ({ row }) => <CapabilityEnabledBadge enabled={row.original.isEnabled} />,
      filterFn: (row, columnId, value) =>
        !value || value === 'all' || String(row.getValue(columnId)) === value,
      enableSorting: true,
      size: 130,
    },
    {
      accessorKey: 'timeoutMs',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableT('columns.timeout')}
          icon={Timer02Icon}
        />
      ),
      cell: ({ row }) => (
        <span className="font-mono text-sm tabular-nums">
          {t('units.milliseconds', { value: row.original.timeoutMs })}
        </span>
      ),
      enableSorting: true,
      size: 115,
    },
    {
      accessorKey: 'maxRetries',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={tableT('columns.retries')} />
      ),
      cell: ({ row }) => (
        <span className="font-mono text-sm tabular-nums">{row.original.maxRetries}</span>
      ),
      enableSorting: true,
      size: 100,
    },
    {
      accessorKey: 'lastVerifiedAt',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tableT('columns.verifiedAt')}
          icon={Calendar03Icon}
        />
      ),
      cell: ({ row }) =>
        row.original.lastVerifiedAt ? (
          <DateDisplay value={row.original.lastVerifiedAt} variant="datetime" />
        ) : (
          <UnavailableValue label={tableT('notVerified')} className="text-xs" />
        ),
      enableSorting: true,
      size: 175,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">{tableT('columns.actions')}</span>,
      cell: ({ row }) => {
        const capability = row.original;
        const customActions = capability.providerId
          ? [
              {
                label: t('actions.edit'),
                icon: actions.isMutating ? (
                  <Spinner size="sm" />
                ) : (
                  <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
                ),
                disabled: Boolean(actions.isMutating),
                onClick: actions.onEdit,
              },
              {
                label: t('actions.delete'),
                icon: actions.isMutating ? (
                  <Spinner size="sm" />
                ) : (
                  <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
                ),
                disabled: Boolean(actions.isMutating),
                className: 'text-destructive',
                onClick: actions.onDelete,
              },
            ]
          : [];

        return (
          <DataTableRowActions
            row={capability}
            actions={{
              customActions,
            }}
          />
        );
      },
      enableSorting: false,
      enableHiding: false,
      size: 52,
    },
  ];
}
