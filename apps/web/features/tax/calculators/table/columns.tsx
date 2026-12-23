'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { Calendar03Icon, EyeIcon, Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';

import { DateDisplay } from '@/components/common/date-display';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { Button } from '@workspace/ui/components/button';

import { buildTaxCalculatorSearchText, isTaxCalculatorCode } from '../presentation';
import type { TaxCalculatorRecord, TaxCalculatorTableActions } from './types';

/** Builds localized read-only columns for the platform calculator catalog. */
export function useTaxCalculatorColumns(
  actions: TaxCalculatorTableActions,
): ColumnDef<TaxCalculatorRecord>[] {
  const t = useTranslations('admin.tax.calculators');
  const locale = useLocale();

  return [
    {
      accessorKey: 'code',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.code')} icon={Settings02Icon} />
      ),
      cell: ({ row }) => <code className="font-mono text-xs">{row.original.code}</code>,
      enableSorting: false,
      size: 210,
    },
    {
      accessorKey: 'name',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.name')} icon={Settings02Icon} />
      ),
      cell: ({ row }) =>
        isTaxCalculatorCode(row.original.code)
          ? t(`catalog.${row.original.code}.name`)
          : row.original.name,
      enableSorting: false,
      size: 240,
    },
    {
      accessorKey: 'kind',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.kind')} icon={Settings02Icon} />
      ),
      cell: ({ row }) => t(`kinds.${row.original.kind}`),
      enableSorting: false,
      size: 150,
    },
    {
      accessorKey: 'rulesCount',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={t('table.rulesCount')}
          icon={Settings02Icon}
        />
      ),
      cell: ({ row }) => row.original.rulesCount,
      enableSorting: false,
      size: 120,
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.createdAt')} icon={Calendar03Icon} />
      ),
      cell: ({ row }) => (
        <DateDisplay value={row.original.createdAt} locale={locale} variant="short" />
      ),
      enableSorting: false,
      size: 160,
    },
    {
      id: 'searchText',
      accessorFn: (record) =>
        buildTaxCalculatorSearchText(
          record,
          isTaxCalculatorCode(record.code) ? t(`catalog.${record.code}.name`) : record.name,
          t(`kinds.${record.kind}`),
        ),
      header: t('table.code'),
      enableHiding: false,
      enableSorting: false,
      filterFn: 'includesString',
    },
    {
      id: 'actions',
      header: t('table.actions'),
      cell: ({ row }) => (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`${t('actions.view')}: ${row.original.code}`}
          onClick={() => actions.onView(row.original.code)}
        >
          <HugeiconsIcon icon={EyeIcon} className="size-4" aria-hidden />
        </Button>
      ),
      enableSorting: false,
      enableHiding: false,
      size: 56,
    },
  ];
}
