'use client';

import { useMemo, useState } from 'react';
import {
  Add01Icon,
  CheckmarkCircle02Icon,
  PuzzleIcon,
  RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import type { CapabilityResponse } from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { IntegrationCapabilitiesTable } from '@/features/integrations/capabilities/table/table';
import {
  useDeleteIntegrationCapability,
  useIntegrationCapabilities,
  useUpdateIntegrationCapability,
} from '@/features/integrations/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';

const CAPABILITY_PAGE_SIZE = 50;

/** Administration page for the platform capability catalogue and its settings. */
export default function IntegrationCapabilitiesPage() {
  const t = useTranslations('integrations.capabilities');
  const [cursor, setCursor] = useState<string | undefined>();
  const [cursorHistory, setCursorHistory] = useState<Array<string | undefined>>([]);
  const [pendingDelete, setPendingDelete] = useState<CapabilityResponse | null>(null);
  const query = useIntegrationCapabilities({
    limit: CAPABILITY_PAGE_SIZE,
    ...(cursor ? { cursor } : {}),
  });
  const updateCapability = useUpdateIntegrationCapability();
  const deleteCapability = useDeleteIntegrationCapability();

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const enabledCount = useMemo(() => items.filter((item) => item.isEnabled).length, [items]);
  const error = query.error ?? updateCapability.error ?? deleteCapability.error;
  const isMutating = updateCapability.isPending || deleteCapability.isPending;

  function retry() {
    updateCapability.reset();
    deleteCapability.reset();
    void query.refetch();
  }

  function openCreate() {
    setOverlayTarget({ mode: 'foreign-create', resource: 'integrations.capabilities' });
  }

  function openEdit(capability: CapabilityResponse) {
    if (!capability.providerId) return;
    setOverlayTarget({
      mode: 'foreign-edit',
      resource: 'integrations.capabilities',
      id: capability.id,
    });
  }

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={t('page.eyebrow')}
        eyebrowIcon={PuzzleIcon}
        title={t('page.title')}
        description={t('page.description')}
        badges={[
          { label: t('page.globalBadge') },
          ...(!query.isPending && !error
            ? [
                {
                  label: t('page.enabledCount', { count: enabledCount }),
                  icon: CheckmarkCircle02Icon,
                },
              ]
            : []),
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
              aria-label={t(query.isFetching ? 'actions.refreshing' : 'actions.refresh')}
              className="h-10 w-10 justify-center p-0 sm:w-auto sm:gap-2 sm:px-4"
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                className={query.isFetching ? 'size-4 animate-spin' : 'size-4'}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {t(query.isFetching ? 'actions.refreshing' : 'actions.refresh')}
              </span>
            </Button>
            <Button type="button" onClick={openCreate} className="h-10 gap-2 px-4">
              <HugeiconsIcon icon={Add01Icon} className="size-4" aria-hidden="true" />
              {t('actions.create')}
            </Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{t('table.title')}</h2>
        {!query.isPending && !error && (
          <Badge variant="outline">{t('table.count', { count: items.length })}</Badge>
        )}
      </div>

      {error ? (
        <ErrorState
          error={error}
          onRetry={retry}
          isPending={query.isFetching || isMutating}
          retryLabel={t('actions.retry')}
          variant="inline"
        />
      ) : query.isPending ? (
        <LoadingState
          variant="centered"
          label={t('page.loading')}
          description={t('page.loadingDescription')}
        />
      ) : (
        <IntegrationCapabilitiesTable
          data={items}
          isLoading={query.isPending}
          actions={{
            onEdit: openEdit,
            onDelete: setPendingDelete,
            isMutating,
          }}
          onRowClick={(capability) =>
            setOverlayTarget({
              mode: 'foreign-view',
              resource: 'integrations.capabilities',
              id: capability.id,
            })
          }
        />
      )}

      <nav className="mt-4 flex items-center justify-between" aria-label={t('table.pagination')}>
        <Button
          type="button"
          variant="outline"
          disabled={cursorHistory.length === 0 || query.isFetching}
          onClick={() => {
            if (cursorHistory.length === 0) return;
            setCursor(cursorHistory[cursorHistory.length - 1]);
            setCursorHistory((history) => history.slice(0, -1));
          }}
        >
          {t('actions.previous')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!query.data?.nextCursor || query.isFetching}
          onClick={() => {
            const nextCursor = query.data?.nextCursor;
            if (!nextCursor) return;
            setCursorHistory((history) => [...history, cursor]);
            setCursor(nextCursor);
          }}
        >
          {t('actions.next')}
        </Button>
      </nav>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteCapability.isPending) setPendingDelete(null);
        }}
        onConfirm={() => {
          if (!pendingDelete?.providerId) return;
          deleteCapability.mutate(
            {
              providerId: pendingDelete.providerId,
              connectionId: pendingDelete.connectionId,
              capabilityId: pendingDelete.id,
            },
            { onSuccess: () => setPendingDelete(null) },
          );
        }}
        isPending={deleteCapability.isPending}
        title={t('confirm.deleteTitle')}
        description={t('confirm.deleteDescription', {
          code: pendingDelete?.capabilityCode ?? '',
        })}
        confirmLabel={t('actions.delete')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      />
    </PageContainer>
  );
}
