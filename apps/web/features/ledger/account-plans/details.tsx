'use client';

import * as React from 'react';
import {
  CheckmarkCircle02Icon,
  Delete02Icon,
  File02Icon,
  PencilEdit01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useLocale, useTranslations } from 'next-intl';
import { useAuth } from '@/providers/auth-provider';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { DetailActionBar } from '@/components/common/detail-action-bar';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { ErrorState } from '@/components/common/error-state';
import { Can } from '@/components/common/permission-gate';
import { StatusBadge } from '@/components/common/status-badge';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { useCountry } from '@/features/reference/hooks';
import {
  useAccountPlan,
  useDeleteAccountPlan,
  useValidateAccountPlan,
} from '@/features/ledger/hooks';
import { PERMISSION } from '@/lib/constants/permissions';
import { getLocalizedCountryName } from '@/lib/utils/country';
import { Button } from '@workspace/ui/components/button';

export function AccountPlansDetails({
  id,
  onClose,
  onEdit,
}: ResourceDetailsProps): React.JSX.Element {
  const t = useTranslations('admin.reference.accountPlans');
  const locale = useLocale();
  const { session } = useAuth();
  const permissionSession = session ? { permissions: session.platformPermissions } : null;
  const query = useAccountPlan(id);
  const plan = query.data;
  const countryQuery = useCountry(plan?.countryCode ?? '', {
    enabled: Boolean(plan?.countryCode),
  });
  const validate = useValidateAccountPlan();
  const remove = useDeleteAccountPlan();
  const [confirmValidate, setConfirmValidate] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [actionError, setActionError] = React.useState<Error | null>(null);

  if (query.isPending) {
    return (
      <RouteLoadingState
        variant="centered"
        label={t('detail.loading')}
        description={t('detail.loadingDescription')}
      />
    );
  }
  if (query.isError || !plan) {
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

  const country = countryQuery.data;
  const countryFallback = country
    ? locale.startsWith('fr')
      ? country.nameFr
      : country.nameEn
    : (plan.countryCode ?? '');
  const countryName = plan.countryCode
    ? getLocalizedCountryName(plan.countryCode, locale, countryFallback)
    : t('form.noCountry');
  const isDraft = plan.status === 'draft';
  const canValidate =
    isDraft && Boolean(plan.sourceReference?.trim()) && plan.createdBy !== session?.user.id;

  const handleValidate = async () => {
    setActionError(null);
    try {
      await validate.mutateAsync(id);
      setConfirmValidate(false);
    } catch (error) {
      setActionError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleDelete = async () => {
    setActionError(null);
    try {
      await remove.mutateAsync(id);
      setConfirmDelete(false);
      onClose();
    } catch (error) {
      setActionError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const formatDate = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(new Date(value))
      : '—';

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-5">
      <header className="bg-muted/30 flex min-w-0 items-center gap-3 rounded-xl border p-4">
        <div className="bg-background text-primary flex size-12 shrink-0 items-center justify-center rounded-full border">
          <HugeiconsIcon icon={File02Icon} className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="wrap-break-word text-lg font-semibold">{plan.name}</h2>
          <p className="text-muted-foreground mt-1 font-mono text-sm">
            {plan.code} · {plan.version}
          </p>
        </div>
        <StatusBadge status={plan.status} />
      </header>

      <DetailFieldSet title={t('detail.sections.identity')}>
        <dl className="min-w-0 space-y-4">
          <DetailField label={t('form.name')} value={plan.name} />
          <DetailField label={t('form.code')} value={plan.code} mono />
          <DetailField label={t('form.version')} value={plan.version} mono />
          <DetailField label={t('form.country')}>
            {countryName}
            {plan.countryCode && (
              <span className="text-muted-foreground ml-2 font-mono text-xs">
                {plan.countryCode}
              </span>
            )}
          </DetailField>
        </dl>
        {countryQuery.isError && plan.countryCode && (
          <ErrorState
            error={countryQuery.error}
            onRetry={() => void countryQuery.refetch()}
            isPending={countryQuery.isFetching}
            retryLabel={t('actions.retry')}
            variant="inline"
            className="mt-4"
          />
        )}
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.validation')}>
        <dl className="min-w-0 space-y-4">
          <DetailField label={t('table.status')}>
            <StatusBadge status={plan.status} />
          </DetailField>
          <DetailField label={t('form.sourceReference')}>
            {plan.sourceReference || t('detail.noSource')}
          </DetailField>
          <DetailField label={t('detail.validatedBy')} mono>
            {plan.validatedBy ?? '—'}
          </DetailField>
          <DetailField label={t('detail.validatedAt')}>{formatDate(plan.validatedAt)}</DetailField>
        </dl>
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.traceability')}>
        <dl className="min-w-0 space-y-4">
          <DetailField label={t('detail.createdBy')} mono>
            {plan.createdBy}
          </DetailField>
          <DetailField label={t('table.createdAt')}>{formatDate(plan.createdAt)}</DetailField>
        </dl>
      </DetailFieldSet>

      <Can session={permissionSession} permission={PERMISSION.PLATFORM_MANAGE_REFERENCES}>
        <DetailActionBar>
          {isDraft && onEdit && (
            <Button type="button" onClick={() => onEdit?.()} className="h-10 gap-2">
              <HugeiconsIcon icon={PencilEdit01Icon} className="size-4" aria-hidden />
              {t('actions.edit')}
            </Button>
          )}
          {canValidate && (
            <Button
              type="button"
              variant="outline"
              disabled={validate.isPending}
              onClick={() => {
                setActionError(null);
                setConfirmValidate(true);
              }}
              className="h-10 gap-2"
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" aria-hidden />
              {t('actions.validate')}
            </Button>
          )}
          {isDraft && (
            <Button
              type="button"
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => {
                setActionError(null);
                setConfirmDelete(true);
              }}
              className="h-10 gap-2"
            >
              <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
              {t('actions.delete')}
            </Button>
          )}
        </DetailActionBar>
      </Can>

      <ConfirmDialog
        open={confirmValidate}
        onOpenChange={setConfirmValidate}
        onConfirm={handleValidate}
        isPending={validate.isPending}
        title={t('validate.title')}
        description={t('validate.description', { label: plan.name })}
        confirmLabel={t('actions.validate')}
        cancelLabel={t('actions.cancel')}
      >
        {actionError && <ErrorState error={actionError} retryable={false} variant="compact" />}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onConfirm={handleDelete}
        isPending={remove.isPending}
        title={t('delete.title')}
        description={t('delete.description', { label: plan.name })}
        confirmLabel={t('actions.delete')}
        cancelLabel={t('actions.cancel')}
        variant="destructive"
      >
        {actionError && <ErrorState error={actionError} retryable={false} variant="compact" />}
      </ConfirmDialog>
    </div>
  );
}
