'use client';

import * as React from 'react';
import { CalculatorIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { keepPreviousData } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { AccountPlansControllerListQuery, AccountPlanResponse } from '@workspace/contracts';

import { Can } from '@/components/common/permission-gate';
import { ErrorState } from '@/components/common/error-state';
import { Spinner } from '@/components/common/loading';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { PageLoading } from '@/components/layout/page-loading';
import { DataTable } from '@/components/tables/data-table';
import { useAccountPlanColumns } from '@/features/ledger/account-plans/columns';
import { useAccountPlans } from '@/features/ledger/hooks';
import { useAuth } from '@/providers/auth-provider';
import { setOverlayTarget } from '@/lib/constants/routes';
import { PERMISSION } from '@/lib/constants/permissions';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

export default function AccountPlansListPage(): React.JSX.Element {
  const t = useTranslations('admin.reference.accountPlans');
  const { session } = useAuth();
  const permissionSession = session ? { permissions: session.platformPermissions } : null;
  const [query, setQuery] = React.useState<AccountPlansControllerListQuery>({
    limit: 50,
  });
  const [cursorHistory, setCursorHistory] = React.useState<Array<string | undefined>>([undefined]);
  const list = useAccountPlans(query, { placeholderData: keepPreviousData });
  const columns = useAccountPlanColumns();
  const rows = list.data?.items ?? [];
  const isInitialLoading = list.isPending && !list.data;

  const changeFilters = (patch: Partial<AccountPlansControllerListQuery>) => {
    setCursorHistory([undefined]);
    setQuery((current) => ({
      ...current,
      ...patch,
      cursor: undefined,
    }));
  };

  const handlePageChange = (pageIndex: number) => {
    if (pageIndex > cursorHistory.length - 1) {
      const nextCursor = list.data?.nextCursor;
      if (!nextCursor) return;
      const nextHistory = [...cursorHistory, nextCursor];
      setCursorHistory(nextHistory);
      setQuery((current) => ({ ...current, cursor: nextCursor }));
      return;
    }

    const nextHistory = cursorHistory.slice(0, pageIndex + 1);
    setCursorHistory(nextHistory);
    setQuery((current) => ({
      ...current,
      cursor: nextHistory[pageIndex],
    }));
  };

  if (isInitialLoading) {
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
            ? [
                {
                  label: t('page.currentPageCount', {
                    count: rows.length,
                  }),
                },
              ]
            : []),
          ...(query.status === 'draft'
            ? [{ label: t('statuses.draft') }]
            : query.status === 'validated'
              ? [{ label: t('statuses.validated') }]
              : query.status === 'retired'
                ? [{ label: t('statuses.retired') }]
                : []),
        ]}
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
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
            <Can session={permissionSession} permission={PERMISSION.PLATFORM_MANAGE_REFERENCES}>
              <Button
                type="button"
                className="h-10 w-full rounded-lg sm:w-auto"
                onClick={() => setOverlayTarget({ mode: 'create' })}
              >
                {t('actions.create')}
              </Button>
            </Can>
          </div>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <Input
          value={query.q ?? ''}
          placeholder={t('table.searchPlaceholder')}
          aria-label={t('table.searchPlaceholder')}
          onChange={(event) => changeFilters({ q: event.target.value || undefined })}
        />
        <Select
          value={query.status ?? 'all'}
          onValueChange={(value) =>
            changeFilters({
              status:
                value === 'draft' || value === 'validated' || value === 'retired'
                  ? value
                  : undefined,
            })
          }
        >
          <SelectTrigger aria-label={t('filters.status')}>
            <SelectValue placeholder={t('filters.status')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('filters.allStatuses')}</SelectItem>
            <SelectItem value="draft">{t('statuses.draft')}</SelectItem>
            <SelectItem value="validated">{t('statuses.validated')}</SelectItem>
            <SelectItem value="retired">{t('statuses.retired')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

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
        <DataTable<AccountPlanResponse, unknown>
          columns={columns}
          data={rows}
          enableRowSelection={false}
          enableToolbar={false}
          manualPagination
          paginationMode="cursor"
          pageIndex={cursorHistory.length - 1}
          pageSize={query.limit ?? 50}
          pageSizeOptions={[10, 20, 50, 100, 200]}
          hasNextPage={Boolean(list.data.nextCursor)}
          paginationLoading={list.isFetching}
          onPageChange={handlePageChange}
          onPageSizeChange={(limit) => changeFilters({ limit })}
          pageSizeLabel={t('pagination.limit')}
          pageLabel={t('pagination.page', {
            current: cursorHistory.length,
          })}
          skeletonRows={8}
          onRowClick={(plan) => setOverlayTarget({ mode: 'view', id: plan.id })}
          emptyTitle={t(query.q || query.status ? 'table.emptySearchTitle' : 'table.emptyTitle')}
          emptyDescription={t(
            query.q || query.status ? 'table.emptySearchDescription' : 'table.emptyDescription',
          )}
          onCreateNew={() => setOverlayTarget({ mode: 'create' })}
          canCreate={session?.platformPermissions.has(PERMISSION.PLATFORM_MANAGE_REFERENCES)}
          createButtonText={t('actions.create')}
          className="min-w-0"
        />
      )}
    </PageContainer>
  );
}
