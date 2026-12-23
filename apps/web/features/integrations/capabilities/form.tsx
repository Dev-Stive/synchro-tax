'use client';

/**
 * Formulaire dédié aux capacités configurées sur une connexion.
 *
 * En création, il charge les types de capacité et les connexions disponibles
 * sans remplacer les erreurs API par des données locales. Lorsqu'il est ouvert
 * depuis une connexion, `parentId` fixe cette relation et le formulaire
 * retrouve le fournisseur parent. En édition, l'identité du fournisseur,
 * de la connexion et du type est immuable; seules les options d'exécution
 * sont envoyées à l'API.
 *
 * Les bornes locales améliorent le retour immédiat, tandis que le backend
 * reste l'autorité de validation. Les mutations transmettent exclusivement
 * les DTO générés depuis OpenAPI.
 *
 * @module features/integrations/capabilities/form
 */
import { useMemo, useState } from 'react';
import { Cancel01Icon, FloppyDiskIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';

import type { CapabilityResponse } from '@workspace/contracts';
import { Button } from '@workspace/ui/components/button';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';

import { ErrorState } from '@/components/common/error-state';
import { Spinner } from '@/components/common/loading';
import { FormAlert } from '@/components/form/form-alert';
import { ResourceFormField as FormField } from '@/components/form/form-field';
import { FormSection } from '@/components/form/form-section';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceFormProps } from '@/components/layout/resource-overlay';
import {
  useCreateIntegrationCapability,
  useIntegrationCapability,
  useIntegrationCapabilityTypes,
  useIntegrationConnection,
  useIntegrationProviderConnections,
  useIntegrationProviders,
  useUpdateIntegrationCapability,
} from '@/features/integrations/hooks';

import { CAPABILITY_MODES } from './presentation';

type CapabilityMode = (typeof CAPABILITY_MODES)[number];
type CapabilityFormValues = {
  providerId: string;
  connectionId: string;
  capabilityCode: string;
  mode: CapabilityMode;
  isEnabled: boolean;
  timeoutMs: number;
  maxRetries: number;
  breakerThreshold: number;
  breakerCooldownSeconds: number;
};
type ValidationKey =
  | 'form.providerRequired'
  | 'form.connectionRequired'
  | 'form.typeRequired'
  | 'form.invalidMode'
  | 'form.invalidTimeout'
  | 'form.invalidRetries'
  | 'form.invalidThreshold'
  | 'form.invalidCooldown'
  | 'form.enabledRequiresMode';

const CAPABILITY_FORM_FIELDS = [
  'providerId',
  'connectionId',
  'capabilityCode',
  'mode',
  'isEnabled',
  'timeoutMs',
  'maxRetries',
  'breakerThreshold',
  'breakerCooldownSeconds',
] as const satisfies readonly (keyof CapabilityFormValues)[];

const EMPTY_VALUES: CapabilityFormValues = {
  providerId: '',
  connectionId: '',
  capabilityCode: '',
  mode: 'disabled',
  isEnabled: false,
  timeoutMs: 10_000,
  maxRetries: 3,
  breakerThreshold: 5,
  breakerCooldownSeconds: 60,
};

/** Construit le schéma avec des messages localisés propres à la ressource. */
function createSchema(t: (key: ValidationKey) => string) {
  return z
    .object({
      providerId: z.string().min(1, t('form.providerRequired')),
      connectionId: z.string().min(1, t('form.connectionRequired')),
      capabilityCode: z.string().min(1, t('form.typeRequired')),
      mode: z.enum(CAPABILITY_MODES, { error: t('form.invalidMode') }),
      isEnabled: z.boolean(),
      timeoutMs: z.number().int().min(500, t('form.invalidTimeout')).max(120_000),
      maxRetries: z.number().int().min(0, t('form.invalidRetries')).max(10),
      breakerThreshold: z.number().int().min(1, t('form.invalidThreshold')).max(32_767),
      breakerCooldownSeconds: z.number().int().min(1, t('form.invalidCooldown')).max(2_147_483_647),
    })
    .superRefine((values, context) => {
      if (values.isEnabled && values.mode === 'disabled') {
        context.addIssue({
          code: 'custom',
          path: ['mode'],
          message: t('form.enabledRequiresMode'),
        });
      }
    });
}

/**
 * Charge une capacité en édition et affiche son formulaire de configuration.
 *
 * @param props Mode, ressource/connexion parente et callbacks du `ResourceOverlay`.
 * @returns Chargement, erreur ou formulaire de création/mise à jour.
 */
export function IntegrationCapabilityForm({
  mode,
  id,
  parentId,
  onSuccess,
  onCancel,
}: ResourceFormProps) {
  const t = useTranslations('integrations.capabilities');
  const detail = useIntegrationCapability(id, { enabled: mode === 'edit' && Boolean(id) });
  const parentConnection = useIntegrationConnection(parentId, {
    enabled: mode === 'create' && Boolean(parentId),
  });

  if (mode === 'edit' && !id) {
    return <ErrorState error={t('detail.notFound')} retryable={false} />;
  }
  if (mode === 'edit' && detail.isPending) {
    return <LoadingState variant="centered" label={t('detail.loading')} />;
  }
  if (mode === 'edit' && (detail.isError || !detail.data)) {
    return (
      <ErrorState
        error={detail.error ?? t('detail.notFound')}
        onRetry={() => void detail.refetch()}
        isPending={detail.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  return (
    <CapabilityFormBody
      key={mode === 'edit' ? detail.data?.id : `create:${parentId ?? 'unscoped'}`}
      initial={mode === 'edit' ? detail.data : undefined}
      parentId={parentId}
      parentProviderId={parentConnection.data?.providerId ?? undefined}
      parentIsLoading={parentConnection.isPending}
      parentError={parentConnection.error}
      onRetryParent={() => void parentConnection.refetch()}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}

interface CapabilityFormBodyProps {
  /** Configuration chargée pour une modification; absente en création. */
  initial?: CapabilityResponse;
  /** Connexion qui a ouvert le formulaire depuis sa vue imbriquée. */
  parentId?: string;
  /** Fournisseur dérivé de cette connexion par l'API. */
  parentProviderId?: string;
  /** État de lecture de la connexion parente. */
  parentIsLoading: boolean;
  /** Erreur de lecture de la connexion parente. */
  parentError: Error | null;
  /** Relit la connexion lorsqu'elle a été chargée depuis une route imbriquée. */
  onRetryParent: () => void;
  /** Ferme l'overlay après un enregistrement confirmé. */
  onSuccess: () => void;
  /** Ferme l'overlay sans envoyer de mutation. */
  onCancel: () => void;
}

/** Gère les champs, les références de création, la validation et la mutation. */
function CapabilityFormBody({
  initial,
  parentId,
  parentProviderId,
  parentIsLoading,
  parentError,
  onRetryParent,
  onSuccess,
  onCancel,
}: CapabilityFormBodyProps) {
  const t = useTranslations('integrations.capabilities');
  const schema = useMemo(() => createSchema((key) => t(key)), [t]);
  const providersQuery = useIntegrationProviders(
    { limit: 100 },
    { enabled: !initial && !parentId },
  );
  const values = useState<CapabilityFormValues>(() =>
    initial
      ? {
          providerId: initial.providerId ?? '',
          connectionId: initial.connectionId,
          capabilityCode: initial.capabilityCode,
          mode: initial.mode,
          isEnabled: initial.isEnabled,
          timeoutMs: initial.timeoutMs,
          maxRetries: initial.maxRetries,
          breakerThreshold: initial.breakerThreshold,
          breakerCooldownSeconds: initial.breakerCooldownSeconds,
        }
      : {
          ...EMPTY_VALUES,
          providerId: parentProviderId ?? '',
          connectionId: parentId ?? '',
        },
  );
  const [formValues, setValues] = values;
  const selectedProviderId = parentId ? (parentProviderId ?? '') : formValues.providerId;
  const connectionsQuery = useIntegrationProviderConnections(
    selectedProviderId,
    { limit: 100 },
    { enabled: !initial && !parentId && Boolean(selectedProviderId) },
  );
  const typesQuery = useIntegrationCapabilityTypes({ limit: 200 }, { enabled: !initial });
  const create = useCreateIntegrationCapability();
  const update = useUpdateIntegrationCapability();
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CapabilityFormValues, string>>
  >({});
  const [formError, setFormError] = useState<Error | null>(null);
  const isPending = create.isPending || update.isPending;
  const referenceError =
    parentError ?? providersQuery.error ?? connectionsQuery.error ?? typesQuery.error;
  const unsupportedParentScope =
    !initial && Boolean(parentId) && !parentIsLoading && !parentError && !parentProviderId;
  const isLoadingReferences =
    (Boolean(parentId) && parentIsLoading) ||
    (!initial && !parentId && providersQuery.isPending) ||
    (!initial && !parentId && Boolean(selectedProviderId) && connectionsQuery.isPending) ||
    (!initial && typesQuery.isPending);

  const setField = <K extends keyof CapabilityFormValues>(
    field: K,
    value: CapabilityFormValues[K],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = schema.safeParse({
      ...formValues,
      providerId: initial?.providerId ?? selectedProviderId,
      connectionId: initial?.connectionId ?? parentId ?? formValues.connectionId,
    });
    if (!parsed.success) {
      const errors: Partial<Record<keyof CapabilityFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        const fieldName = CAPABILITY_FORM_FIELDS.find((candidate) => candidate === field);
        if (fieldName) {
          errors[fieldName] ??= issue.message;
        }
      }
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    const { providerId, connectionId, capabilityCode, ...configuration } = parsed.data;
    setFieldErrors({});
    setFormError(null);
    if (initial) {
      update.mutate(
        {
          providerId: initial.providerId ?? '',
          connectionId: initial.connectionId,
          capabilityId: initial.id,
          body: configuration,
        },
        { onSuccess, onError: setFormError },
      );
      return;
    }

    create.mutate(
      { providerId, connectionId, body: { capabilityCode, ...configuration } },
      { onSuccess, onError: setFormError },
    );
  };

  const providers = providersQuery.data?.items ?? [];
  const connections = connectionsQuery.data?.items ?? [];
  const types = typesQuery.data?.items ?? [];

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {referenceError && !parentIsLoading && (
        <ErrorState
          error={referenceError}
          onRetry={() => {
            if (parentError) onRetryParent();
            if (providersQuery.isError) void providersQuery.refetch();
            if (connectionsQuery.isError) void connectionsQuery.refetch();
            if (typesQuery.isError) void typesQuery.refetch();
          }}
          isPending={
            parentIsLoading ||
            providersQuery.isFetching ||
            connectionsQuery.isFetching ||
            typesQuery.isFetching
          }
        />
      )}
      {unsupportedParentScope && (
        <ErrorState error={t('form.providerRequired')} retryable={false} />
      )}
      {formError && <FormAlert alert={formError.message} variant="error" />}
      {!initial && isLoadingReferences && (
        <LoadingState variant="inline" label={t('form.loadingReferences')} />
      )}

      <FormSection
        title={t('form.sections.relationships')}
        description={t('form.createDescription')}
      >
        {!initial && !parentId && (
          <FormField
            id="capability-provider"
            label={t('fields.provider')}
            required
            error={fieldErrors.providerId}
          >
            <Select
              value={formValues.providerId}
              onValueChange={(value) => {
                setField('providerId', value ?? '');
                setField('connectionId', '');
              }}
              disabled={isPending || providersQuery.isPending}
            >
              <SelectTrigger id="capability-provider">
                <SelectValue placeholder={t('form.selectProvider')} />
              </SelectTrigger>
              <SelectContent>
                {providers.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.name} ({provider.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
        {!initial && !parentId && (
          <FormField
            id="capability-connection"
            label={t('fields.connection')}
            required
            error={fieldErrors.connectionId}
          >
            <Select
              value={formValues.connectionId}
              onValueChange={(value) => setField('connectionId', value ?? '')}
              disabled={isPending || !selectedProviderId || connectionsQuery.isPending}
            >
              <SelectTrigger id="capability-connection">
                <SelectValue placeholder={t('form.selectConnection')} />
              </SelectTrigger>
              <SelectContent>
                {connections.map((connection) => (
                  <SelectItem key={connection.id} value={connection.id}>
                    {connection.label} ({connection.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
        {!initial && (
          <FormField
            id="capability-type"
            label={t('fields.type')}
            required
            error={fieldErrors.capabilityCode}
          >
            <Select
              value={formValues.capabilityCode}
              onValueChange={(value) => setField('capabilityCode', value ?? '')}
              disabled={isPending || typesQuery.isPending}
            >
              <SelectTrigger id="capability-type">
                <SelectValue placeholder={t('form.selectType')} />
              </SelectTrigger>
              <SelectContent>
                {types.map((type) => (
                  <SelectItem key={type.code} value={type.code}>
                    {type.code} — {type.description}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
        {initial && (
          <p className="text-muted-foreground text-sm">
            {initial.capabilityCode} · {initial.connectionCode}
          </p>
        )}
      </FormSection>

      <FormSection title={t('form.sections.runtime')} description={t('form.editDescription')}>
        <FormField id="capability-mode" label={t('fields.mode')} required error={fieldErrors.mode}>
          <Select
            value={formValues.mode}
            onValueChange={(value) => {
              const nextMode = CAPABILITY_MODES.find((candidate) => candidate === value);
              if (nextMode) setField('mode', nextMode);
            }}
            disabled={isPending}
          >
            <SelectTrigger id="capability-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CAPABILITY_MODES.map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {t(`modes.${mode}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField
          id="capability-enabled"
          label={t('fields.enabled')}
          error={fieldErrors.isEnabled}
        >
          <Input
            id="capability-enabled"
            type="checkbox"
            checked={formValues.isEnabled}
            onChange={(event) => setField('isEnabled', event.target.checked)}
            disabled={isPending}
            className="size-4"
          />
          <p className="text-muted-foreground text-xs">{t('form.enabledDescription')}</p>
        </FormField>
      </FormSection>

      <FormSection
        title={t('form.sections.resilience')}
        description={t('form.sections.resilienceDescription')}
      >
        <NumberFormField
          id="capability-timeout"
          label={t('fields.timeout')}
          value={formValues.timeoutMs}
          error={fieldErrors.timeoutMs}
          onChange={(value) => setField('timeoutMs', value)}
          disabled={isPending}
        />
        <NumberFormField
          id="capability-retries"
          label={t('fields.retries')}
          value={formValues.maxRetries}
          error={fieldErrors.maxRetries}
          onChange={(value) => setField('maxRetries', value)}
          disabled={isPending}
        />
        <NumberFormField
          id="capability-breaker-threshold"
          label={t('fields.breakerThreshold')}
          value={formValues.breakerThreshold}
          error={fieldErrors.breakerThreshold}
          onChange={(value) => setField('breakerThreshold', value)}
          disabled={isPending}
        />
        <NumberFormField
          id="capability-breaker-cooldown"
          label={t('fields.breakerCooldown')}
          value={formValues.breakerCooldownSeconds}
          error={fieldErrors.breakerCooldownSeconds}
          onChange={(value) => setField('breakerCooldownSeconds', value)}
          disabled={isPending}
        />
      </FormSection>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          <HugeiconsIcon icon={Cancel01Icon} className="mr-2 size-4" aria-hidden />
          {t('actions.cancel')}
        </Button>
        <Button
          type="submit"
          disabled={
            isPending || isLoadingReferences || Boolean(referenceError) || unsupportedParentScope
          }
        >
          {isPending ? (
            <Spinner size="sm" />
          ) : (
            <HugeiconsIcon icon={FloppyDiskIcon} className="mr-2 size-4" aria-hidden />
          )}
          {isPending ? t('actions.saving') : t('actions.save')}
        </Button>
      </div>
    </form>
  );
}

interface NumberFormFieldProps {
  /** Stable DOM id for label and input association. */
  id: string;
  /** Localized visible field label. */
  label: string;
  /** Current integer value. */
  value: number;
  /** Localized field validation error. */
  error?: string;
  /** Update callback for a parsed integer. */
  onChange: (value: number) => void;
  /** Prevents edits while a request is pending. */
  disabled: boolean;
}

/** Accessible numeric field used for resilient request configuration. */
function NumberFormField({ id, label, value, error, onChange, disabled }: NumberFormFieldProps) {
  return (
    <FormField id={id} label={label} required error={error}>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        disabled={disabled}
      />
    </FormField>
  );
}
