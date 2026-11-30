'use client';

/**
 * Rôle : page de gestion plateforme des catégories comptables système et
 * organisationnelles.
 *
 * La page détient la query serveur, charge les catégories par TanStack Query
 * et transmet les données à la table prop-driven. Les formulaires et fiches
 * passent par l'overlay de référentiel; les suppressions de lignes restent
 * confirmées et les erreurs API sont présentées explicitement.
 *
 * Dépend de : `usePlatformAccountingCategories`, mutations catégories,
 * `AccountingCategoriesTable`, `PageHeader`, `ConfirmDialog` et contrats UI.
 * Utilisé par la route `/admin/accounting/accounting-categories`.
 */

import * as React from 'react';
import { CalculatorIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { keepPreviousData } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { AccountingCategoryResponse } from '@workspace/contracts';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ErrorState } from '@/components/common/error-state';
import { Spinner } from '@/components/common/loading';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { PageLoading } from '@/components/layout/page-loading';
import { AccountingCategoriesTable } from '@/features/accounting/categories/table/table';
import type {
  AccountingCategoriesTableQuery,
  AccountingCategoryRow,
} from '@/features/accounting/categories/table/types';
import {
  useDeletePlatformAccountingCategory,
  usePlatformAccountingCategories,
} from '@/features/accounting/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';
import { Button } from '@workspace/ui/components/button';

/**
 * Liste interactive de catégories avec filtres, pagination keyset et actions.
 *
 * @returns En-tête, état de chargement/erreur, table et confirmation de suppression.
 */
export default function AccountingCategoriesListPage(): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  const [query, setQuery] = React.useState<AccountingCategoriesTableQuery>({ limit: 50 });
  const list = usePlatformAccountingCategories(query, { placeholderData: keepPreviousData });
  const remove = useDeletePlatformAccountingCategory();
  const [deletingCategory, setDeletingCategory] = React.useState<AccountingCategoryResponse | null>(
    null,
  );
  const [deleteError, setDeleteError] = React.useState<Error | null>(null);
  const rows = list.data?.items ?? [];

  const openDetails = React.useCallback(
    (category: AccountingCategoryRow) => setOverlayTarget({ mode: 'view', id: category.id }),
    [],
  );
  const editCategory = React.useCallback(
    (category: AccountingCategoryRow) => setOverlayTarget({ mode: 'edit', id: category.id }),
    [],
  );
  const startDelete = React.useCallback((category: AccountingCategoryRow) => {
    setDeleteError(null);
    setDeletingCategory(category);
  }, []);

  const handleDelete = async () => {
    if (!deletingCategory) return;
    setDeleteError(null);
    try {
      await remove.mutateAsync(deletingCategory.id);
      setDeletingCategory(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  if (list.isPending && !list.data) {
    return <PageLoading label={t('page.loading')} />;
  }

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        title={t('page.title')}
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={CalculatorIcon}
        description={t('page.description')}
        className="mb-6"
        badges={[
          ...(list.data && !list.isError
            ? [{ label: t('page.currentPageCount', { count: rows.length }) }]
            : []),
          ...(query.scopeKind
            ? [{ label: `${t('filters.scope')}: ${t(`scopes.${query.scopeKind}`)}` }]
            : []),
          ...(query.kind ? [{ label: `${t('filters.kind')}: ${t(`kinds.${query.kind}`)}` }] : []),
        ]}
        actions={
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full rounded-lg sm:w-auto"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
          >
            {list.isFetching ? (
              <Spinner size="sm" ariaLabel={t('actions.refreshing')} />
            ) : (
              <HugeiconsIcon icon={RefreshIcon} className="size-4" aria-hidden />
            )}
            {list.isFetching ? t('actions.refreshing') : t('actions.refresh')}
          </Button>
        }
      />

      {list.isError && (
        <ErrorState
          error={list.error}
          onRetry={() => void list.refetch()}
          isPending={list.isFetching}
          variant="inline"
          className="mb-5 max-w-none"
          retryLabel={t('actions.retry')}
        />
      )}

      {!list.isError && list.data && (
        <AccountingCategoriesTable
          data={rows}
          query={query}
          nextCursor={list.data.nextCursor ?? null}
          isLoading={list.isFetching}
          onQueryChange={setQuery}
          onRowClick={openDetails}
          onCreateClick={() => setOverlayTarget({ mode: 'create' })}
          actions={{
            onViewDetails: openDetails,
            onEdit: editCategory,
            onDelete: startDelete,
          }}
          skeletonRows={8}
        />
      )}

      <ConfirmDialog
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingCategory(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleDelete}
        isPending={remove.isPending}
        title={t('delete.title')}
        description={
          deletingCategory ? t('delete.description', { label: deletingCategory.label }) : undefined
        }
        confirmLabel={t('actions.delete')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      >
        {deleteError && <ErrorState error={deleteError} retryable={false} variant="compact" />}
      </ConfirmDialog>
    </PageContainer>
  );
}
