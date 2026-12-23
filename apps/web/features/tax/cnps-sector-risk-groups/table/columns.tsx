'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { Calendar03Icon, Settings02Icon } from '@hugeicons/core-free-icons';
import { useLocale, useTranslations } from 'next-intl';

import { DateDisplay } from '@/components/common/date-display';
import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { getCnpsRateTranslationKey } from '../presentation';
import type { CnpsSectorRiskGroup } from '../types';

/** Localizes the columns of the country-scoped CNPS sector table. */
export function useCnpsSectorRiskGroupColumns(): ColumnDef<CnpsSectorRiskGroup>[] {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const locale = useLocale();

  return [
    {
      accessorKey: 'sectorCode',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={t('table.sectorCode')}
          icon={Settings02Icon}
        />
      ),
      cell: ({ row }) => <code className="font-mono text-xs">{row.original.sectorCode}</code>,
      enableSorting: false,
      size: 180,
    },
    {
      accessorKey: 'sectorLabel',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={t('table.sectorLabel')}
          icon={Settings02Icon}
        />
      ),
      enableSorting: false,
      size: 280,
    },
    {
      accessorKey: 'riskGroup',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.riskGroup')} icon={Settings02Icon} />
      ),
      cell: ({ row }) => (
        <span className="bg-muted rounded-md px-2 py-1 text-xs font-semibold">
          {t(`riskGroups.${row.original.riskGroup}`)}
        </span>
      ),
      enableSorting: false,
      size: 150,
    },
    {
      accessorKey: 'atRate',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.atRate')} icon={Settings02Icon} />
      ),
      cell: ({ row }) => t(`rates.${getCnpsRateTranslationKey(row.original.atRate)}`),
      enableSorting: false,
      size: 140,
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
      accessorFn: (record) => `${record.sectorCode} ${record.sectorLabel} ${record.riskGroup}`,
      header: t('table.sectorLabel'),
      enableHiding: false,
      enableSorting: false,
      filterFn: 'includesString',
    },
  ];
}
