'use client';

import { useState } from 'react';
import { Settings02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { toast } from '@workspace/ui/components/toast';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useTaxScope } from '@/features/tax/scope/hooks';
import { useCnpsSectorRiskGroups, useDeleteCnpsSectorRiskGroup } from '@/features/tax/hooks';
import { setOverlayTarget } from '@/lib/constants/routes';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

import { CnpsSectorRiskGroupsTable } from './table/table';
import type { CnpsSectorRiskGroup } from './types';

/** Country-scoped CNPS sector and occupational-risk administration page. */
export function CnpsSectorRiskGroupsPage(): React.JSX.Element {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const scope = useTaxScope();
  const countryCode = scope.data?.countryCode ?? '';
  const query = useCnpsSectorRiskGroups(countryCode);
  const remove = useDeleteCnpsSectorRiskGroup();
  const [deleteRecord, setDeleteRecord] = useState<CnpsSectorRiskGroup | null>(null);

  const confirmDelete = async () => {
    if (!deleteRecord) return;
    try {
      await remove.mutateAsync({ id: deleteRecord.id, idempotencyKey: crypto.randomUUID() });
      setDeleteRecord(null);
      toast.add({ type: 'success', description: t('feedback.deleted') });
    } catch (error) {
      toast.add({ type: 'error', description: getErrorMessage(toApiError(error)) });
    }
  };

  if (scope.isPending && !scope.data) {
    return <LoadingState variant="centered" label={t('scope.loading')} />;
  }

  if (countryCode !== 'CM') {
    return (
      <PageContainer as="main" size="wide">
        <PageHeader title={t('title')} description={t('description')} />
        <div
          role="status"
          className="border-border bg-muted/30 text-muted-foreground flex items-start gap-3 rounded-xl border p-5"
        >
          <HugeiconsIcon icon={Settings02Icon} className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>{t('scope.required')}</p>
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer as="main" size="wide">
        <PageHeader title={t('title')} description={t('description')} />
        <ErrorState
          error={query.error}
          title={t('errors.loadTitle')}
          onRetry={() => void query.refetch()}
          isPending={query.isFetching}
          retryLabel={t('actions.retry')}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer as="main" size="wide">
      <PageHeader title={t('title')} eyebrow={t('eyebrow')} description={t('description')} />

      <CnpsSectorRiskGroupsTable
        data={query.data?.items ?? []}
        isLoading={query.isPending}
        actions={{
          onView: (record) => setOverlayTarget({ mode: 'view', id: record.id }),
          onEdit: (record) => setOverlayTarget({ mode: 'edit', id: record.id }),
          onDelete: setDeleteRecord,
        }}
        onCreate={() => setOverlayTarget({ mode: 'create' })}
      />

      <ConfirmDialog
        open={deleteRecord !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setDeleteRecord(null);
        }}
        onConfirm={() => void confirmDelete()}
        isPending={remove.isPending}
        title={t('delete.title')}
        description={t('delete.description', {
          sector: deleteRecord?.sectorLabel ?? '',
        })}
        confirmLabel={t('actions.delete')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      />
    </PageContainer>
  );
}

CnpsSectorRiskGroupsPage.displayName = 'CnpsSectorRiskGroupsPage';
