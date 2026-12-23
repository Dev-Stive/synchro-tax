'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { toast } from '@workspace/ui/components/toast';

import { ResourceFormField as FormField } from '@/components/form/form-field';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceFormProps } from '@/components/layout/resource-overlay';
import {
  useCnpsSectorRiskGroups,
  useCreateCnpsSectorRiskGroup,
  useUpdateCnpsSectorRiskGroup,
} from '@/features/tax/hooks';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

import { getCnpsRateTranslationKey } from './presentation';
import type { CnpsSectorRiskGroup } from './types';

const RISK_GROUPS = ['A', 'B', 'C'] as const;
const AT_RATES = ['0.0175', '0.025', '0.05'] as const;

/** Create or edit a CNPS sector from the country-scoped resource overlay. */
export function CnpsSectorRiskGroupForm({
  mode,
  id,
  onSuccess,
  onCancel,
}: ResourceFormProps): React.JSX.Element {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const records = useCnpsSectorRiskGroups('CM', {
    enabled: mode === 'edit' && Boolean(id),
  });
  const create = useCreateCnpsSectorRiskGroup();
  const update = useUpdateCnpsSectorRiskGroup();
  const record = mode === 'edit' ? records.data?.items.find((item) => item.id === id) : undefined;
  const isPending = create.isPending || update.isPending;

  if (mode === 'edit' && !id) {
    return <ErrorState error={t('detail.notFound')} retryable={false} />;
  }
  if (mode === 'edit' && records.isPending) {
    return <LoadingState variant="centered" label={t('form.loading')} />;
  }
  if (mode === 'edit' && (records.isError || !record)) {
    return (
      <ErrorState
        error={records.error ?? t('detail.notFound')}
        onRetry={() => void records.refetch()}
        isPending={records.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  return (
    <CnpsSectorRiskGroupFormBody
      key={mode === 'edit' ? record?.id : 'create'}
      record={record}
      isPending={isPending}
      onCancel={onCancel}
      onSubmit={async (values) => {
        try {
          if (record) {
            await update.mutateAsync({
              id: record.id,
              body: {
                sectorLabel: values.sectorLabel,
                riskGroup: values.riskGroup,
                atRate: values.atRate,
              },
              idempotencyKey: crypto.randomUUID(),
            });
            toast.add({ type: 'success', description: t('feedback.updated') });
          } else {
            await create.mutateAsync({
              body: values,
              idempotencyKey: crypto.randomUUID(),
            });
            toast.add({ type: 'success', description: t('feedback.created') });
          }
          onSuccess();
        } catch (error) {
          toast.add({ type: 'error', description: getErrorMessage(toApiError(error)) });
        }
      }}
    />
  );
}

interface FormValues {
  sectorCode: string;
  sectorLabel: string;
  riskGroup: CnpsSectorRiskGroup['riskGroup'];
  atRate: CnpsSectorRiskGroup['atRate'];
}

function CnpsSectorRiskGroupFormBody({
  record,
  isPending,
  onCancel,
  onSubmit,
}: {
  record?: CnpsSectorRiskGroup;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (values: FormValues) => Promise<void>;
}): React.JSX.Element {
  const t = useTranslations('admin.tax.cnpsSectorRiskGroups');
  const [values, setValues] = useState<FormValues>({
    sectorCode: record?.sectorCode ?? '',
    sectorLabel: record?.sectorLabel ?? '',
    riskGroup: record?.riskGroup ?? 'A',
    atRate: record?.atRate ?? '0.0175',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});

  const setField = <K extends keyof FormValues>(field: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Partial<Record<keyof FormValues, string>> = {};
    const sectorCode = values.sectorCode.trim();
    const sectorLabel = values.sectorLabel.trim();
    if (!record && !/^[a-z][a-z0-9_]{1,63}$/.test(sectorCode)) {
      nextErrors.sectorCode = t('form.validation.sectorCode');
    }
    if (!sectorLabel || sectorLabel.length > 160) {
      nextErrors.sectorLabel = t('form.validation.sectorLabel');
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    void onSubmit({
      ...values,
      sectorCode,
      sectorLabel,
    });
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <FormField
        id="cnps-sector-code"
        label={t('form.sectorCode')}
        description={record ? t('form.codeImmutable') : t('form.codeDescription')}
        error={errors.sectorCode}
        required={!record}
        variant="underline"
      >
        <Input
          id="cnps-sector-code"
          value={values.sectorCode}
          onChange={(event) => setField('sectorCode', event.target.value)}
          required={!record}
          minLength={2}
          maxLength={64}
          pattern="[a-z][a-z0-9_]*"
          disabled={Boolean(record) || isPending}
          autoComplete="off"
          aria-invalid={Boolean(errors.sectorCode)}
        />
      </FormField>

      <FormField
        id="cnps-sector-label"
        label={t('form.sectorLabel')}
        error={errors.sectorLabel}
        required
        variant="underline"
      >
        <Input
          id="cnps-sector-label"
          value={values.sectorLabel}
          onChange={(event) => setField('sectorLabel', event.target.value)}
          required
          maxLength={160}
          disabled={isPending}
          aria-invalid={Boolean(errors.sectorLabel)}
        />
      </FormField>

      <FormField id="cnps-risk-group" label={t('form.riskGroup')} required variant="underline">
        <Select
          value={values.riskGroup}
          onValueChange={(value) => {
            if (value === 'A' || value === 'B' || value === 'C') {
              setField('riskGroup', value);
            }
          }}
          disabled={isPending}
        >
          <SelectTrigger id="cnps-risk-group">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RISK_GROUPS.map((group) => (
              <SelectItem key={group} value={group}>
                {t(`riskGroups.${group}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField id="cnps-at-rate" label={t('form.atRate')} required variant="underline">
        <Select
          value={values.atRate}
          onValueChange={(value) => {
            if (value === '0.0175' || value === '0.025' || value === '0.05') {
              setField('atRate', value);
            }
          }}
          disabled={isPending}
        >
          <SelectTrigger id="cnps-at-rate">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {AT_RATES.map((rate) => (
              <SelectItem key={rate} value={rate}>
                {t(`rates.${getCnpsRateTranslationKey(rate)}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          {t('actions.cancel')}
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? t('actions.saving') : record ? t('actions.save') : t('actions.create')}
        </Button>
      </div>
    </form>
  );
}

CnpsSectorRiskGroupForm.displayName = 'CnpsSectorRiskGroupForm';
