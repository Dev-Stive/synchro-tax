'use client';

/**
 * @module accounting/accounting-categories/details
 * @description Fiche de détail overlay d'une catégorie comptable plateforme.
 *
 * Les informations sont regroupées dans des fieldsets en colonne unique.
 * La portée système est non supprimable; pour une catégorie d'organisation,
 * le backend demeure l'autorité finale et peut refuser la suppression si une
 * écriture comptable la référence.
 *
 * Utilisé par `features/accounting/overlay/registry.tsx`.
 */

import * as React from 'react';
import {
  CalculatorIcon,
  Delete02Icon,
  PencilEdit01Icon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DetailActionBar } from '@/components/common/detail-action-bar';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { ErrorState } from '@/components/common/error-state';
import { Can } from '@/components/common/permission-gate';
import { StatusBadge } from '@/components/common/status-badge';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { ReferenceLink } from '@/components/tables/factory';
import {
  useDeletePlatformAccountingCategory,
  usePlatformAccountingCategory,
} from '@/features/accounting/hooks';
import { adminPaths } from '@/lib/constants/routes';
import { PERMISSION } from '@/lib/constants/permissions';
import { useAuth } from '@/providers/auth-provider';
import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

/**
 * Charge et présente une catégorie; expose les actions permises par sa portée.
 *
 * @param props UUID de la catégorie et callbacks de fermeture/édition.
 * @returns Chargement, erreur ou détail de catégorie comptable.
 */
export function AccountingCategoriesDetails({
  id,
  onClose,
  onEdit,
}: ResourceDetailsProps): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  const locale = useLocale();
  const { session } = useAuth();
  const permissionSession = session ? { permissions: session.platformPermissions } : null;
  const query = usePlatformAccountingCategory(id);
  const remove = useDeletePlatformAccountingCategory();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<Error | null>(null);
  const category = query.data;

  if (query.isPending) {
    return (
      <RouteLoadingState
        variant="centered"
        label={t('detail.loading')}
        description={t('detail.loadingDescription')}
      />
    );
  }
  if (query.isError || !category) {
    return (
      <ErrorState
        error={query.error ?? t('detail.loadError')}
        title={t('detail.notFound')}
        onRetry={() => void query.refetch()}
        isPending={query.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  const handleDelete = async () => {
    setDeleteError(null);
    try {
      await remove.mutateAsync(id);
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setDeleteError(error instanceof Error ? error : new Error(String(error)));
    }
  };
  const kindIcon = category.kind === 'income' ? Wallet02Icon : CalculatorIcon;

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-5">
      <header className="bg-muted/30 flex min-w-0 items-center gap-3 rounded-xl border p-4">
        <div className="bg-background text-primary flex size-12 shrink-0 items-center justify-center rounded-full border">
          <HugeiconsIcon icon={kindIcon} className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">{category.label}</h2>
          <p className="text-muted-foreground mt-1 truncate font-mono text-sm">{category.code}</p>
        </div>
        <Badge variant={category.isSystem ? 'default' : 'secondary'}>
          {t(`scopes.${category.isSystem ? 'system' : 'organization'}`)}
        </Badge>
      </header>

      <DetailFieldSet title={t('detail.sections.identity')}>
        <dl className="min-w-0 space-y-4">
          <DetailField label={t('table.label')}>{category.label}</DetailField>
          <DetailField label={t('table.code')} mono>
            <span className="font-mono">{category.code}</span>
          </DetailField>
          <DetailField label={t('table.kind')}>
            <Badge variant="outline" className="gap-1.5">
              <HugeiconsIcon icon={kindIcon} className="size-3.5" aria-hidden />
              {t(`kinds.${category.kind}`)}
            </Badge>
          </DetailField>
        </dl>
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.scope')}>
        <dl className="min-w-0 space-y-4">
          <DetailField label={t('table.scope')}>
            {t(`scopes.${category.isSystem ? 'system' : 'organization'}`)}
          </DetailField>
          {!category.isSystem && (
            <DetailField label={t('table.organization')}>
              {category.organizationId ? (
                <ReferenceLink href={adminPaths.organizationDetail(category.organizationId)}>
                  {category.organizationName ?? category.organizationId}
                </ReferenceLink>
              ) : (
                (category.organizationName ?? '—')
              )}
            </DetailField>
          )}
          <DetailField label={t('table.status')}>
            <StatusBadge status={category.isActive ? 'active' : 'inactive'} />
          </DetailField>
          <DetailField label={t('table.createdAt')}>
            <time dateTime={category.createdAt}>
              {new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(category.createdAt))}
            </time>
          </DetailField>
        </dl>
      </DetailFieldSet>

      <Can session={permissionSession} permission={PERMISSION.PLATFORM_MANAGE_REFERENCES}>
        <DetailActionBar>
          {onEdit && (
            <Button type="button" onClick={() => onEdit()} className="h-10 gap-2">
              <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
              {t('actions.edit')}
            </Button>
          )}
          {!category.isSystem && (
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                setDeleteError(null);
                setConfirmDelete(true);
              }}
              className="h-10"
            >
              <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
              {t('actions.delete')}
            </Button>
          )}
        </DetailActionBar>

        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          onConfirm={handleDelete}
          isPending={remove.isPending}
          title={t('delete.title')}
          description={t('delete.description', { label: category.label })}
          confirmLabel={t('actions.delete')}
          cancelLabel={t('actions.cancel')}
          variant="destructive"
        >
          {deleteError && <ErrorState error={deleteError} retryable={false} variant="compact" />}
        </ConfirmDialog>
      </Can>
    </div>
  );
}
