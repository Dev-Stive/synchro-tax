'use client';

import * as React from 'react';
import { z } from 'zod';
import { useLocale, useTranslations } from 'next-intl';
import { Cancel01Icon, FloppyDiskIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type {
  AccountPlanResponse,
  CreateAccountPlanRequest,
  UpdateAccountPlanRequest,
} from '@workspace/contracts';

import { ErrorState } from '@/components/common/error-state';
import { FormAlert } from '@/components/form/form-alert';
import { ResourceFormField as FormField } from '@/components/form/form-field';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import type { ResourceFormProps } from '@/components/layout/resource-overlay';
import { useEnabledCountries } from '@/features/reference/hooks';
import {
  useAccountPlan,
  useCreateAccountPlan,
  useUpdateAccountPlan,
} from '@/features/ledger/hooks';
import { getLocalizedCountryName } from '@/lib/utils/country';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

const accountPlanFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9_]+$/),
  version: z.string().trim().min(1).max(20),
  name: z.string().trim().min(1).max(200),
  countryCode: z.string(),
  sourceReference: z.string().max(1000),
});

export type AccountPlansFormProps = ResourceFormProps;

export function AccountPlansForm(props: AccountPlansFormProps): React.JSX.Element {
  const t = useTranslations('admin.reference.accountPlans');
  const id = props.id ?? '';
  const query = useAccountPlan(id, {
    enabled: props.mode === 'edit' && Boolean(id),
  });

  if (props.mode === 'create') return <AccountPlanFormBody {...props} />;
  if (!id) {
    return <ErrorState error={t('detail.loadError')} retryable={false} variant="compact" />;
  }
  if (query.isPending) {
    return (
      <RouteLoadingState
        variant="centered"
        label={t('detail.loading')}
        description={t('detail.loadingDescription')}
      />
    );
  }
  if (query.isError || !query.data) {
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
  if (query.data.status !== 'draft') {
    return <ErrorState error={t('form.draftOnly')} retryable={false} variant="compact" />;
  }

  return <AccountPlanFormBody key={query.data.id} {...props} initial={query.data} />;
}

function AccountPlanFormBody(
  props: AccountPlansFormProps & { initial?: AccountPlanResponse },
): React.JSX.Element {
  const t = useTranslations('admin.reference.accountPlans');
  const locale = useLocale();
  const countries = useEnabledCountries();
  const create = useCreateAccountPlan();
  const update = useUpdateAccountPlan();
  const initial = props.initial;
  const [values, setValues] = React.useState({
    code: initial?.code ?? '',
    version: initial?.version ?? '',
    name: initial?.name ?? '',
    countryCode: initial?.countryCode ?? '',
    sourceReference: initial?.sourceReference ?? '',
  });
  const [validationError, setValidationError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<Error | null>(null);
  const hasAttemptedSubmit = React.useRef(false);
  const isPending = create.isPending || update.isPending;

  const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    const next = { ...values, [key]: value };
    setValues(next);
    setValidationError(
      hasAttemptedSubmit.current && !accountPlanFormSchema.safeParse(next).success
        ? t('validation.invalidForm')
        : null,
    );
  };

  const selectedCountry = values.countryCode
    ? countries.data?.find((country) => country.code === values.countryCode)
    : undefined;
  const selectedCountryLabel = selectedCountry
    ? getLocalizedCountryName(
        selectedCountry.code,
        locale,
        locale.startsWith('fr') ? selectedCountry.nameFr : selectedCountry.nameEn,
      )
    : values.countryCode || t('form.noCountry');

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = accountPlanFormSchema.safeParse(values);
    if (!parsed.success) {
      hasAttemptedSubmit.current = true;
      setValidationError(t('validation.invalidForm'));
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    const sourceReference = parsed.data.sourceReference.trim() || null;
    const countryCode = parsed.data.countryCode || null;

    try {
      if (initial) {
        const body: UpdateAccountPlanRequest = {
          name: parsed.data.name,
          countryCode,
          sourceReference,
        };
        await update.mutateAsync({ id: initial.id, body });
      } else {
        const body: CreateAccountPlanRequest = {
          code: parsed.data.code,
          version: parsed.data.version,
          name: parsed.data.name,
          countryCode,
          sourceReference,
        };
        await create.mutateAsync(body);
      }
      props.onSuccess();
    } catch (error) {
      setSubmitError(error instanceof Error ? error : new Error(t('form.submitError')));
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex min-h-full min-w-0 flex-col gap-6 overflow-x-hidden"
    >
      <section className="space-y-4">
        <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
          {t('detail.sections.identity')}
        </h3>
        <FormField id="account-plan-code" label={t('form.code')} required>
          <Input
            id="account-plan-code"
            value={values.code}
            autoComplete="off"
            className="font-mono"
            disabled={Boolean(initial) || isPending}
            onChange={(event) => setField('code', event.target.value.toLowerCase())}
          />
        </FormField>
        <FormField id="account-plan-version" label={t('form.version')} required>
          <Input
            id="account-plan-version"
            value={values.version}
            maxLength={20}
            className="font-mono"
            disabled={Boolean(initial) || isPending}
            onChange={(event) => setField('version', event.target.value)}
          />
        </FormField>
        <FormField id="account-plan-name" label={t('form.name')} required>
          <Input
            id="account-plan-name"
            value={values.name}
            maxLength={200}
            disabled={isPending}
            onChange={(event) => setField('name', event.target.value)}
          />
        </FormField>
        <FormField id="account-plan-country" label={t('form.country')}>
          <Select
            value={values.countryCode || 'none'}
            disabled={isPending || countries.isPending}
            onValueChange={(value) =>
              setField('countryCode', !value || value === 'none' ? '' : value)
            }
          >
            <SelectTrigger id="account-plan-country" className="w-full">
              <SelectValue placeholder={t('form.selectCountry')}>
                {selectedCountryLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('form.noCountry')}</SelectItem>
              {values.countryCode && !selectedCountry && values.countryCode !== 'none' && (
                <SelectItem value={values.countryCode}>{values.countryCode}</SelectItem>
              )}
              {(countries.data ?? []).map((country) => (
                <SelectItem key={country.code} value={country.code}>
                  {getLocalizedCountryName(
                    country.code,
                    locale,
                    locale.startsWith('fr') ? country.nameFr : country.nameEn,
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {countries.isError && (
            <ErrorState
              error={countries.error}
              onRetry={() => void countries.refetch()}
              isPending={countries.isFetching}
              retryable
              retryLabel={t('actions.retry')}
              variant="inline"
              className="mt-2"
            />
          )}
        </FormField>
      </section>

      <section className="space-y-4">
        <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
          {t('detail.sections.validation')}
        </h3>
        <FormField
          id="account-plan-source"
          label={t('form.sourceReference')}
          description={t('form.sourceHelp')}
        >
          <Input
            id="account-plan-source"
            value={values.sourceReference}
            maxLength={1000}
            disabled={isPending}
            onChange={(event) => setField('sourceReference', event.target.value)}
          />
        </FormField>
      </section>

      <FormAlert
        alert={validationError ?? submitError?.message}
        onDismiss={() => {
          setValidationError(null);
          setSubmitError(null);
        }}
      />

      <div className="border-border/70 bg-background/95 sticky bottom-0 z-10 -mx-5 mt-auto flex justify-end gap-2 border-t px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 backdrop-blur-md">
        <Button
          type="button"
          variant="outline"
          onClick={props.onCancel}
          disabled={isPending}
          className="h-10"
        >
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
          {t('actions.cancel')}
        </Button>
        <Button type="submit" disabled={isPending} className="h-10 min-w-28">
          <HugeiconsIcon icon={FloppyDiskIcon} className="size-4" aria-hidden />
          {isPending ? t('actions.saving') : t('actions.save')}
        </Button>
      </div>
    </form>
  );
}
