'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Plug01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';

import type {
  CapabilityResponse,
  CreateCapabilityRequest,
  UpdateCapabilityRequest,
} from '@workspace/contracts';
import { Badge } from '@workspace/ui/components/badge';
import { Input } from '@workspace/ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@workspace/ui/components/select';
import { Switch } from '@workspace/ui/components/switch';

import { FormActions } from '@/components/form/form-actions';
import { FormAlert } from '@/components/form/form-alert';
import { ResourceFormField as FormField } from '@/components/form/form-field';
import { FormSection } from '@/components/form/form-section';
import { NumberInput } from '@/components/form/number-input';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceFormProps } from '@/components/layout/resource-overlay';
import { CAPABILITY_MODES } from '@/features/integrations/capabilities/presentation';
import {
  useCreateIntegrationCapability,
  useIntegrationCapability,
  useIntegrationConnection,
  useIntegrationCapabilityTypes,
  useIntegrationProviderConnections,
  useIntegrationProviders,
  useUpdateIntegrationCapability,
} from '@/features/integrations/hooks';
import { getErrorMessage, toApiError } from '@/lib/api/errors';

type CapabilityFormValues = {
  providerId: string;
  connectionId: string;
  capabilityCode: string;
  mode: CapabilityResponse['mode'];
  isEnabled: boolean;
  timeoutMs: number | null;
  maxRetries: number | null;
  breakerThreshold: number | null;
  breakerCooldownSeconds: number | null;
};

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

type CapabilityValidationKey =
  | 'form.providerRequired'
  | 'form.connectionRequired'
  | 'form.typeRequired'
  | 'form.invalidMode'
  | 'form.invalidTimeout'
  | 'form.invalidRetries'
  | 'form.invalidThreshold'
  | 'form.invalidCooldown'
  | 'form.enabledRequiresMode';

function createCapabilitySchema(t: (key: CapabilityValidationKey) => string) {
  return z
    .object({
      providerId: z.string().min(1, t('form.providerRequired')),
      connectionId: z.string().min(1, t('form.connectionRequired')),
      capabilityCode: z.string().min(1, t('form.typeRequired')),
      mode: z.enum(['live', 'sandbox', 'assisted', 'disabled'], {
        error: t('form.invalidMode'),
      }),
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

/** Create or update a configured capability through the parent-scoped API. */
export function IntegrationCapabilityForm({
  mode,
  id,
  parentId,
  onSuccess,
  onCancel,
}: ResourceFormProps) {
  const t = useTranslations('integrations.capabilities');
  const schema = useMemo(() => createCapabilitySchema(t), [t]);
  const isEdit = mode === 'edit';
  const capabilityQuery = useIntegrationCapability(id, { enabled: isEdit && Boolean(id) });
  const parentConnectionQuery = useIntegrationConnection(parentId, {
    enabled: !isEdit && Boolean(parentId),
  });
  const initial = capabilityQuery.data;
  const [values, setValues] = useState<CapabilityFormValues>(() => ({
    providerId: '',
    connectionId: '',
    capabilityCode: '',
    mode: 'disabled',
    isEnabled: false,
    timeoutMs: 10_000,
    maxRetries: 3,
    breakerThreshold: 5,
    breakerCooldownSeconds: 60,
  }));
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof CapabilityFormValues, string>>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const providersQuery = useIntegrationProviders({ limit: 100 }, { enabled: !isEdit && !parentId });
  const selectedProviderId = parentId
    ? (parentConnectionQuery.data?.providerId ?? '')
    : values.providerId;
  const connectionsQuery = useIntegrationProviderConnections(
    selectedProviderId || undefined,
    { limit: 100 },
    { enabled: !isEdit && !parentId && Boolean(selectedProviderId) },
  );
  const typesQuery = useIntegrationCapabilityTypes({ limit: 200 }, { enabled: !isEdit });
  const createCapability = useCreateIntegrationCapability();
  const updateCapability = useUpdateIntegrationCapability();
  const isMutating = createCapability.isPending || updateCapability.isPending;

  if (isEdit && capabilityQuery.isPending) {
    return (
      <LoadingState
        variant="centered"
        label={t('detail.loading')}
        description={t('detail.loadingDescription')}
      />
    );
  }

  if (isEdit && (capabilityQuery.isError || !initial)) {
    return (
      <FormAlert
        alert={getErrorMessage(capabilityQuery.error, t('form.loadError'))}
        variant="error"
      />
    );
  }

  const currentValues: CapabilityFormValues = initial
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
        ...values,
        providerId: selectedProviderId,
        connectionId: parentId ?? values.connectionId,
      };

  const updateValue = <K extends keyof CapabilityFormValues>(
    key: K,
    value: CapabilityFormValues[K],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
  };

  const providers = providersQuery.data?.items ?? [];
  const connections = connectionsQuery.data?.items ?? [];
  const capabilityTypes = typesQuery.data?.items ?? [];
  const referenceError =
    parentConnectionQuery.error ??
    providersQuery.error ??
    connectionsQuery.error ??
    typesQuery.error ??
    undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsed = schema.safeParse(currentValues);
    if (!parsed.success) {
      const errors: Partial<Record<keyof CapabilityFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = CAPABILITY_FORM_FIELDS.find((candidate) => candidate === issue.path[0]);
        if (field) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }

    const { providerId, connectionId, capabilityCode, ...settings } = parsed.data;

    try {
      createCapability.reset();
      updateCapability.reset();
      if (isEdit && initial?.providerId) {
        const body: UpdateCapabilityRequest = settings;
        await updateCapability.mutateAsync({
          providerId: initial.providerId,
          connectionId: initial.connectionId,
          capabilityId: initial.id,
          body,
        });
      } else if (!isEdit) {
        const body: CreateCapabilityRequest = { capabilityCode, ...settings };
        await createCapability.mutateAsync({ providerId, connectionId, body });
      }
      onSuccess();
    } catch (error) {
      setSubmitError(getErrorMessage(toApiError(error), t('form.submitError')));
    }
  }

  const formError = submitError;
  const isLoadingReferences =
    (Boolean(parentId) && parentConnectionQuery.isPending) ||
    (!parentId && providersQuery.isPending) ||
    typesQuery.isPending ||
    (!parentId && Boolean(selectedProviderId) && connectionsQuery.isPending);
  const selectedMode = currentValues.mode;

  return (
    <form onSubmit={submit} className="flex min-h-full min-w-0 flex-col gap-6" noValidate>
      {formError && <FormAlert alert={formError} variant="error" />}
      {!isEdit && referenceError && (
        <FormAlert
          alert={getErrorMessage(referenceError, t('form.referencesLoadError'))}
          variant="error"
        />
      )}

      <div className="border-border/70 bg-muted/30 flex min-w-0 items-center gap-3 rounded-lg border p-3">
        <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
          <HugeiconsIcon icon={Plug01Icon} className="size-4" aria-hidden />
        </span>
        <p className="text-muted-foreground min-w-0 text-sm leading-5">
          {t(isEdit ? 'form.editDescription' : 'form.createDescription')}
        </p>
      </div>

      {!isEdit && isLoadingReferences && (
        <LoadingState variant="inline" label={t('form.loadingReferences')} />
      )}

      <FormSection
        title={t('form.sections.relationships')}
        description={t('form.sections.relationshipsDescription')}
        divided={false}
      >
        {!isEdit && (
          <>
            <FormField
              id="capability-provider"
              label={t('fields.provider')}
              required
              error={fieldErrors.providerId}
              variant="underline"
            >
              <Select
                value={currentValues.providerId}
                onValueChange={(providerId) => {
                  updateValue('providerId', providerId ?? '');
                  updateValue('connectionId', '');
                }}
                disabled={
                  Boolean(parentId) ||
                  isMutating ||
                  providersQuery.isPending ||
                  providers.length === 0
                }
              >
                <SelectTrigger id="capability-provider" className="h-10 w-full">
                  <SelectValue placeholder={t('form.selectProvider')} />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name}{' '}
                      <span className="text-muted-foreground">({provider.code})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              id="capability-connection"
              label={t('fields.connection')}
              required
              error={fieldErrors.connectionId}
              variant="underline"
            >
              <Select
                value={currentValues.connectionId}
                onValueChange={(connectionId) => updateValue('connectionId', connectionId ?? '')}
                disabled={
                  Boolean(parentId) ||
                  isMutating ||
                  !selectedProviderId ||
                  connectionsQuery.isPending ||
                  connections.length === 0
                }
              >
                <SelectTrigger id="capability-connection" className="h-10 w-full">
                  <SelectValue placeholder={t('form.selectConnection')} />
                </SelectTrigger>
                <SelectContent>
                  {connections.map((connection) => (
                    <SelectItem key={connection.id} value={connection.id}>
                      {connection.label}{' '}
                      <span className="text-muted-foreground">({connection.code})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              id="capability-type"
              label={t('fields.type')}
              required
              error={fieldErrors.capabilityCode}
              variant="underline"
            >
              <Select
                value={currentValues.capabilityCode}
                onValueChange={(capabilityCode) =>
                  updateValue('capabilityCode', capabilityCode ?? '')
                }
                disabled={isMutating || typesQuery.isPending || capabilityTypes.length === 0}
              >
                <SelectTrigger id="capability-type" className="h-10 w-full">
                  <SelectValue placeholder={t('form.selectType')} />
                </SelectTrigger>
                <SelectContent>
                  {capabilityTypes.map((capabilityType) => (
                    <SelectItem key={capabilityType.code} value={capabilityType.code}>
                      <span className="flex min-w-0 items-center gap-2">
                        <Badge variant="outline">{capabilityType.category}</Badge>
                        <code className="truncate font-mono text-xs">{capabilityType.code}</code>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </>
        )}

        {isEdit && initial && (
          <dl className="space-y-3 rounded-lg border p-4">
            <FormReference label={t('fields.provider')} value={initial.providerCode ?? '—'} />
            <FormReference label={t('fields.connection')} value={initial.connectionCode} />
            <FormReference label={t('fields.type')} value={initial.capabilityCode} />
          </dl>
        )}
      </FormSection>

      <FormSection
        title={t('form.sections.runtime')}
        description={t('form.sections.runtimeDescription')}
      >
        <FormField
          id="capability-mode"
          label={t('fields.mode')}
          required
          error={fieldErrors.mode}
          variant="underline"
        >
          <Select
            value={currentValues.mode}
            onValueChange={(value) => {
              const nextMode = CAPABILITY_MODES.find((candidate) => candidate === value);
              if (!nextMode) return;
              updateValue('mode', nextMode);
              if (nextMode === 'disabled') updateValue('isEnabled', false);
            }}
            disabled={isMutating}
          >
            <SelectTrigger id="capability-mode" className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(['live', 'sandbox', 'assisted', 'disabled'] as const).map((capabilityMode) => (
                <SelectItem key={capabilityMode} value={capabilityMode}>
                  {t(`modes.${capabilityMode}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          id="capability-enabled"
          label={t('fields.enabled')}
          description={t('form.enabledDescription')}
          error={fieldErrors.isEnabled}
          variant="underline"
        >
          <Switch
            id="capability-enabled"
            checked={currentValues.isEnabled}
            onCheckedChange={(isEnabled) => updateValue('isEnabled', isEnabled)}
            disabled={isMutating || selectedMode === 'disabled'}
          />
        </FormField>
      </FormSection>

      <FormSection
        title={t('form.sections.resilience')}
        description={t('form.sections.resilienceDescription')}
      >
        <FormField
          id="capability-timeout"
          label={t('fields.timeout')}
          description={t('form.timeoutDescription')}
          error={fieldErrors.timeoutMs}
          required
          variant="underline"
        >
          <NumberInput
            id="capability-timeout"
            value={currentValues.timeoutMs}
            onChange={(value) => updateValue('timeoutMs', value)}
            min={500}
            max={120_000}
            disabled={isMutating}
            required
            error={fieldErrors.timeoutMs}
          />
        </FormField>
        <FormField
          id="capability-retries"
          label={t('fields.retries')}
          error={fieldErrors.maxRetries}
          required
          variant="underline"
        >
          <NumberInput
            id="capability-retries"
            value={currentValues.maxRetries}
            onChange={(value) => updateValue('maxRetries', value)}
            min={0}
            max={10}
            disabled={isMutating}
            required
            error={fieldErrors.maxRetries}
          />
        </FormField>
        <FormField
          id="capability-breaker-threshold"
          label={t('fields.breakerThreshold')}
          error={fieldErrors.breakerThreshold}
          required
          variant="underline"
        >
          <NumberInput
            id="capability-breaker-threshold"
            value={currentValues.breakerThreshold}
            onChange={(value) => updateValue('breakerThreshold', value)}
            min={1}
            max={32_767}
            disabled={isMutating}
            required
            error={fieldErrors.breakerThreshold}
          />
        </FormField>
        <FormField
          id="capability-breaker-cooldown"
          label={t('fields.breakerCooldown')}
          description={t('form.cooldownDescription')}
          error={fieldErrors.breakerCooldownSeconds}
          required
          variant="underline"
        >
          <NumberInput
            id="capability-breaker-cooldown"
            value={currentValues.breakerCooldownSeconds}
            onChange={(value) => updateValue('breakerCooldownSeconds', value)}
            min={1}
            max={2_147_483_647}
            disabled={isMutating}
            required
            error={fieldErrors.breakerCooldownSeconds}
          />
        </FormField>
      </FormSection>

      <FormActions
        submitLabel={t(isEdit ? 'actions.save' : 'actions.create')}
        pendingLabel={t('actions.saving')}
        cancelLabel={t('actions.cancel')}
        isPending={isMutating}
        onCancel={onCancel}
      />
    </form>
  );
}

function FormReference({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[minmax(8rem,0.7fr)_minmax(0,1.3fr)]">
      <dt className="text-muted-foreground text-xs font-medium uppercase tracking-wide">{label}</dt>
      <dd className="wrap-break-word font-mono text-sm">{value}</dd>
    </div>
  );
}
