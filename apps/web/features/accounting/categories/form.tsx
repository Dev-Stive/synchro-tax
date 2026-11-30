'use client';

/**
 * @module accounting/accounting-categories/form
 * @description Formulaire plateforme de création et modification des
 * catégories comptables système.
 *
 * La création plateforme produit toujours une catégorie système; les
 * catégories organisationnelles restent créées dans leur espace comptable.
 * En modification, le code, la nature et la portée restent immuables.
 *
 * Les erreurs de lecture, de validation et de mutation restent visibles;
 * aucun échec n'est transformé en succès.
 *
 * Utilisé par `features/accounting/overlay/registry.tsx`.
 */

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { Cancel01Icon, FloppyDiskIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type {
  AccountingCategoryResponse,
  CreatePlatformAccountingCategoryRequest,
  UpdateAccountingCategoryRequest,
} from '@workspace/contracts';

import { ErrorState } from '@/components/common/error-state';
import { BooleanSetting } from '@/components/form/boolean-setting';
import { FormAlert } from '@/components/form/form-alert';
import { ResourceFormField as FormField } from '@/components/form/form-field';
import { FormHelpDialogText } from '@/components/form/form-help';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import type { ResourceFormProps } from '@/components/layout/resource-overlay';
import {
  useCreatePlatformAccountingCategory,
  usePlatformAccountingCategory,
  useUpdatePlatformAccountingCategory,
} from '@/features/accounting/hooks';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

const categoryFormSchema = z.object({
  kind: z.enum(['income', 'expense']),
  code: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-z0-9_]+$/),
  label: z.string().trim().min(1).max(120),
  isActive: z.boolean(),
});

/** Props du formulaire géré par l'overlay de référentiel. */
export type AccountingCategoriesFormProps = ResourceFormProps;

/**
 * Charge le détail lorsqu'une catégorie est modifiée, puis affiche le formulaire.
 *
 * @param props Mode create/edit, identifiant éventuel et callbacks overlay.
 * @returns Formulaire ou état de chargement/erreur explicite.
 */
export function AccountingCategoriesForm(props: AccountingCategoriesFormProps): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  const id = props.id ?? '';
  const query = usePlatformAccountingCategory(id, {
    enabled: props.mode === 'edit' && Boolean(id),
  });

  if (props.mode === 'create') {
    return <AccountingCategoryFormBody {...props} />;
  }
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

  return <AccountingCategoryFormBody key={query.data.id} {...props} initial={query.data} />;
}

/**
 * Formulaire contrôlé partagé entre création et modification.
 *
 * @param props Callbacks overlay et catégorie initiale éventuelle.
 * @returns Champs de nature, code, libellé et activation.
 */
function AccountingCategoryFormBody(
  props: AccountingCategoriesFormProps & { initial?: AccountingCategoryResponse },
): React.JSX.Element {
  const t = useTranslations('admin.reference.accountingCategories');
  const initial = props.initial;
  const create = useCreatePlatformAccountingCategory();
  const update = useUpdatePlatformAccountingCategory();
  const [values, setValues] = React.useState({
    kind: initial?.kind ?? ('income' as AccountingCategoryResponse['kind']),
    code: initial?.code ?? '',
    label: initial?.label ?? '',
    isActive: initial?.isActive ?? true,
  });
  const [validationError, setValidationError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<Error | null>(null);
  const hasAttemptedSubmit = React.useRef(false);
  const isPending = create.isPending || update.isPending;

  const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
    const nextValues = { ...values, [key]: value };
    setValues(nextValues);
    setValidationError(
      hasAttemptedSubmit.current && !categoryFormSchema.safeParse(nextValues).success
        ? t('validation.invalidForm')
        : null,
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);
    const parsed = categoryFormSchema.safeParse(values);
    if (!parsed.success) {
      hasAttemptedSubmit.current = true;
      setValidationError(t('validation.invalidForm'));
      return;
    }
    setSubmitError(null);

    try {
      if (initial) {
        const body: UpdateAccountingCategoryRequest = {
          label: parsed.data.label,
          isActive: parsed.data.isActive,
        };
        await update.mutateAsync({ id: initial.id, body });
      } else {
        const body: CreatePlatformAccountingCategoryRequest = {
          kind: parsed.data.kind,
          code: parsed.data.code,
          label: parsed.data.label,
          isActive: parsed.data.isActive,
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
        <FormField
          id="accounting-category-kind"
          label={t('form.kind')}
          description={t('form.help.kind')}
          help={
            <FormHelpDialogText
              title={t('form.kind')}
              description={t('form.help.kind')}
              triggerLabel={t('form.help.open')}
            />
          }
          required
          variant="underline"
        >
          <Select
            value={values.kind}
            disabled={Boolean(initial) || isPending}
            onValueChange={(value) => {
              if (value === 'income' || value === 'expense') setField('kind', value);
            }}
          >
            <SelectTrigger id="accounting-category-kind" className="h-10 w-full">
              <SelectValue placeholder={t('form.selectKind')}>
                {t(`kinds.${values.kind}`)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="income">{t('kinds.income')}</SelectItem>
              <SelectItem value="expense">{t('kinds.expense')}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          id="accounting-category-code"
          label={t('form.code')}
          description={t('form.help.code')}
          help={
            <FormHelpDialogText
              title={t('form.code')}
              description={t('form.help.code')}
              triggerLabel={t('form.help.open')}
            />
          }
          required
          variant="underline"
        >
          <Input
            id="accounting-category-code"
            value={values.code}
            autoComplete="off"
            maxLength={60}
            className="h-10 font-mono"
            disabled={Boolean(initial) || isPending}
            onChange={(event) => setField('code', event.target.value.toLowerCase())}
          />
        </FormField>

        <FormField
          id="accounting-category-label"
          label={t('form.label')}
          description={t('form.help.label')}
          help={
            <FormHelpDialogText
              title={t('form.label')}
              description={t('form.help.label')}
              triggerLabel={t('form.help.open')}
            />
          }
          required
          variant="underline"
        >
          <Input
            id="accounting-category-label"
            value={values.label}
            maxLength={120}
            className="h-10"
            disabled={isPending}
            onChange={(event) => setField('label', event.target.value)}
          />
        </FormField>
      </section>

      <section className="space-y-4">
        <h3 className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
          {t('detail.sections.scope')}
        </h3>
        <BooleanSetting
          id="accounting-category-active"
          label={t('form.isActive')}
          description={t('form.isActiveDescription')}
          help={
            <FormHelpDialogText
              title={t('form.isActive')}
              description={t('form.isActiveDescription')}
              triggerLabel={t('form.help.open')}
            />
          }
          checked={values.isActive}
          disabled={isPending}
          onCheckedChange={(checked) => setField('isActive', checked)}
        />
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
