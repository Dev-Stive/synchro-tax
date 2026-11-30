'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AccountPlanResponse, CountryResponse } from '@workspace/contracts';
import type { ColumnDef } from '@tanstack/react-table';

import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { useEnabledCountries } from '@/features/reference/hooks';
import { getLocalizedCountryName } from '@/lib/utils/country';
import { StatusBadge } from '@/components/common/status-badge';

export function useAccountPlanColumns(): ColumnDef<AccountPlanResponse>[] {
  const t = useTranslations('admin.reference.accountPlans.table');
  const locale = useLocale();
  const countries = useEnabledCountries();
  const countriesByCode = React.useMemo(() => {
    const result = new Map<string, CountryResponse>();
    for (const country of countries.data ?? []) result.set(country.code, country);
    return result;
  }, [countries.data]);

  return React.useMemo(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('name')} />,
        cell: ({ row }) => (
          <div className="min-w-40">
            <p className="font-medium">{row.original.name}</p>
            <p className="text-muted-foreground mt-1 font-mono text-xs">
              {row.original.code} · {row.original.version}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'countryCode',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('country')} />,
        cell: ({ row }) => {
          const code = row.original.countryCode;
          if (!code) return <span className="text-muted-foreground">—</span>;
          const country = countriesByCode.get(code);
          const fallback = country
            ? locale.startsWith('fr')
              ? country.nameFr
              : country.nameEn
            : code;
          return (
            <span>
              {getLocalizedCountryName(code, locale, fallback)}
              <span className="text-muted-foreground ml-2 font-mono text-xs">{code}</span>
            </span>
          );
        },
      },
      {
        accessorKey: 'status',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('status')} />,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'createdAt',
        header: ({ column }) => <DataTableColumnHeader column={column} title={t('createdAt')} />,
        cell: ({ row }) => (
          <time dateTime={row.original.createdAt}>
            {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
              new Date(row.original.createdAt),
            )}
          </time>
        ),
      },
    ],
    [countriesByCode, locale, t],
  );
}
