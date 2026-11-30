'use client';

/**
 * @module accounting/accounting-categories/table/columns
 * @description Colonnes de présentation des catégories comptables plateforme.
 *
 * L'avatar de chaque catégorie reprend l'icône de sa nature; les badges
 * distinguent nature, portée et activation. Une catégorie organisationnelle
 * présente son nom lisible (fourni par l'API) plutôt que son UUID. Les valeurs
 * absentes utilisent le libellé neutre partagé et les catégories système ne
 * proposent pas l'action de suppression.
 *
 * Utilisé par `table.tsx`.
 */

import {
  Building03Icon,
  CalculatorIcon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  EyeIcon,
  InformationCircleIcon,
  ReceiptTextIcon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ColumnDef } from '@tanstack/react-table';
import { useLocale, useTranslations } from 'next-intl';

import { DataTableColumnHeader } from '@/components/tables/data-table-column-header';
import { DataTableRowActions } from '@/components/tables/data-table-row-actions';
import type { CustomRowAction } from '@/components/tables/types';
import { BooleanBadge } from '@/components/common/boolean-badge';
import { UnavailableValue } from '@/components/common/unavailable-value';
import { Avatar, AvatarFallback } from '@workspace/ui/components/avatar';
import { Badge } from '@workspace/ui/components/badge';

import type {
  AccountingCategoryKind,
  AccountingCategoryRow,
  AccountingCategoryRowActions,
} from './types.js';

const KIND_ICONS: Record<AccountingCategoryKind, IconSvgElement> = {
  income: Wallet02Icon,
  expense: CalculatorIcon,
};

/**
 * Fabrique les colonnes d'une catégorie comptable.
 *
 * @param actions Callbacks de détail, modification et suppression.
 * @returns Colonnes typées prêtes à consommer par `DataTable`.
 */
export function useAccountingCategoryColumns(
  actions?: AccountingCategoryRowActions,
): ColumnDef<AccountingCategoryRow>[] {
  const t = useTranslations('admin.reference.accountingCategories');
  const tTables = useTranslations('tables');
  const locale = useLocale();
  const hasActions = Boolean(actions?.onViewDetails || actions?.onEdit || actions?.onDelete);
  const customActions: CustomRowAction<AccountingCategoryRow>[] = actions?.onViewDetails
    ? [
        {
          label: t('actions.viewDetails'),
          icon: <HugeiconsIcon icon={EyeIcon} className="size-4" aria-hidden />,
          onClick: actions.onViewDetails,
        },
      ]
    : [];

  const columns: ColumnDef<AccountingCategoryRow>[] = [
    {
      accessorKey: 'label',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.label')} icon={ReceiptTextIcon} />
      ),
      cell: ({ row }) => {
        const kind = row.original.kind;
        return (
          <div className="flex min-w-48 items-center gap-3">
            <Avatar className="size-9">
              <AvatarFallback
                className={
                  kind === 'income'
                    ? 'bg-primary/10 text-primary'
                    : 'bg-destructive/10 text-destructive'
                }
              >
                <HugeiconsIcon icon={KIND_ICONS[kind]} className="size-4" aria-hidden />
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="truncate font-medium">{row.original.label}</div>
              <div className="text-muted-foreground mt-0.5 truncate font-mono text-xs">
                {row.original.code}
              </div>
            </div>
          </div>
        );
      },
      enableSorting: true,
    },
    {
      accessorKey: 'kind',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.kind')} icon={CalculatorIcon} />
      ),
      cell: ({ row }) => {
        const kind = row.original.kind;
        return (
          <Badge variant={kind === 'income' ? 'secondary' : 'outline'} className="gap-1.5">
            <HugeiconsIcon icon={KIND_ICONS[kind]} className="size-3.5" aria-hidden />
            {t(`kinds.${kind}`)}
          </Badge>
        );
      },
    },
    {
      id: 'scope',
      accessorFn: (row) => (row.isSystem ? 'system' : 'organization'),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.scope')} icon={Wallet02Icon} />
      ),
      cell: ({ row }) => (
        <Badge variant={row.original.isSystem ? 'default' : 'secondary'}>
          {t(`scopes.${row.original.isSystem ? 'system' : 'organization'}`)}
        </Badge>
      ),
      enableSorting: true,
    },
    {
      id: 'organization',
      accessorFn: (row) => row.organizationName ?? '',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={t('table.organization')}
          icon={Building03Icon}
        />
      ),
      cell: ({ row }) =>
        row.original.organizationName?.trim() ? (
          <span className="block max-w-56 truncate" title={row.original.organizationName}>
            {row.original.organizationName}
          </span>
        ) : (
          <UnavailableValue label={tTables('notProvided')} />
        ),
      enableSorting: true,
    },
    {
      accessorKey: 'isActive',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={t('table.status')}
          icon={CheckmarkCircle02Icon}
        />
      ),
      cell: ({ row }) => (
        <BooleanBadge
          enabled={row.original.isActive}
          enabledLabel={t('values.enabled')}
          disabledLabel={t('values.disabled')}
        />
      ),
    },
    {
      accessorKey: 'createdAt',
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('table.createdAt')} icon={Calendar03Icon} />
      ),
      cell: ({ row }) => (
        <time
          dateTime={row.original.createdAt}
          className="text-muted-foreground whitespace-nowrap text-sm"
        >
          {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
            new Date(row.original.createdAt),
          )}
        </time>
      ),
      enableSorting: true,
    },
  ];

  if (hasActions) {
    columns.push({
      id: 'actions',
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title={tTables('rowActions')}
          icon={InformationCircleIcon}
        />
      ),
      enableHiding: false,
      cell: ({ row }) => (
        <DataTableRowActions
          row={row.original}
          actions={{
            onEdit: actions?.onEdit,
            onDelete: actions?.onDelete,
            canDelete: (category) => !category.isSystem,
            customActions,
          }}
        />
      ),
    });
  }

  return columns;
}
