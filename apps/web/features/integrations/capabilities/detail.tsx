'use client';

/**
 * Fiche détaillée d'une capacité configurée.
 *
 * La ressource est chargée par son identifiant OpenAPI et ses relations sont
 * présentées séparément : type de capacité, fournisseur et connexion. Les
 * références naviguent vers les overlays dédiés, sans créer de route de
 * détail supplémentaire. Les identifiants restent visibles pour faciliter
 * le support opérationnel.
 *
 * Cette fiche ne modifie aucune donnée. L'édition est disponible uniquement
 * lorsque l'API confirme un fournisseur parent; l'état de santé et les
 * journaux sont des ressources distinctes et restent en lecture seule.
 *
 * Dépend de `useIntegrationCapability`, des composants de fiche communs,
 * des routes d'overlay et des traductions `integrations.capabilities`.
 *
 * @module features/integrations/capabilities/detail
 */
import { Activity01Icon, Cancel01Icon, Plug01Icon, PuzzleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslations } from 'next-intl';

import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';

import { DetailActionBar } from '@/components/common/detail-action-bar';
import { DetailField } from '@/components/common/detail-field';
import { DetailFieldSet } from '@/components/common/detail-fieldset';
import { ErrorState } from '@/components/common/error-state';
import { LoadingState } from '@/components/layout/loading-state';
import type { ResourceDetailsProps } from '@/components/layout/resource-overlay';
import { useIntegrationCapability } from '@/features/integrations/hooks';
import { Link } from '@/i18n/navigation';
import { resourceOverlayPath } from '@/lib/constants/routes';

import { getCapabilityModePresentation } from './presentation';

/**
 * Charge et affiche l'identité, les parents et la configuration d'une capacité.
 *
 * @param props Identifiant de capacité et actions de fermeture/édition du
 *   `ResourceOverlay`.
 * @returns Une fiche structurée ou l'état explicite de chargement/erreur.
 */
export function IntegrationCapabilityDetails({ id, onClose, onEdit }: ResourceDetailsProps) {
  const t = useTranslations('integrations.capabilities');
  const tablesT = useTranslations('tables');
  const query = useIntegrationCapability(id);

  if (query.isPending) {
    return (
      <LoadingState
        variant="centered"
        label={t('detail.loading')}
        description={t('detail.loadingDescription')}
      />
    );
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        error={query.error ?? new Error(t('detail.notFound'))}
        title={t('detail.notFound')}
        onRetry={() => void query.refetch()}
        isPending={query.isFetching}
        retryLabel={t('actions.retry')}
      />
    );
  }

  const capability = query.data;
  const modePresentation = getCapabilityModePresentation(capability.mode);
  const parentConnectionHref = resourceOverlayPath('integrations.connections', {
    mode: 'view',
    id: capability.connectionId,
  });
  const capabilityTypeHref = resourceOverlayPath('integrations.capability-types', {
    mode: 'view',
    id: capability.capabilityCode,
  });
  const healthHref = resourceOverlayPath('integrations.health', {
    mode: 'view',
    id: capability.id,
  });

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-5">
      <header className="flex min-w-0 items-start gap-3">
        <div className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl">
          <HugeiconsIcon icon={PuzzleIcon} className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {t('singular')}
          </p>
          <h2 className="break-all font-mono text-xl font-semibold">{capability.capabilityCode}</h2>
          <p className="text-muted-foreground mt-1 text-sm">{capability.description}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant="outline" className={modePresentation.badgeClassName}>
              <HugeiconsIcon icon={modePresentation.icon} className="mr-1 size-3.5" aria-hidden />
              {t(`modes.${capability.mode}`)}
            </Badge>
            <Badge variant={capability.isEnabled ? 'default' : 'secondary'}>
              {t(capability.isEnabled ? 'status.enabled' : 'status.disabled')}
            </Badge>
          </div>
        </div>
      </header>

      <DetailFieldSet title={t('detail.sections.relationships')}>
        <dl className="space-y-4">
          <DetailField
            label={t('fields.type')}
            value={
              <Link
                className="text-primary inline-flex items-center gap-2 hover:underline"
                href={capabilityTypeHref}
              >
                <HugeiconsIcon icon={PuzzleIcon} className="size-4" aria-hidden />
                <span className="font-mono">{capability.capabilityCode}</span>
              </Link>
            }
          />
          <DetailField
            label={t('detail.fields.providerId')}
            value={capability.providerId ?? t('detail.globalProvider')}
            mono={Boolean(capability.providerId)}
          />
          <DetailField
            label={t('detail.fields.connectionId')}
            value={
              <Link
                className="text-primary inline-flex items-center gap-2 hover:underline"
                href={parentConnectionHref}
              >
                <HugeiconsIcon icon={Plug01Icon} className="size-4" aria-hidden />
                <span className="break-all font-mono">{capability.connectionId}</span>
              </Link>
            }
          />
          <DetailField
            label={t('table.columns.provider')}
            value={capability.providerCode ?? t('detail.globalProvider')}
          />
          <DetailField label={t('table.columns.connection')} value={capability.connectionCode} />
        </dl>
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.configuration')}>
        <dl className="space-y-4">
          <DetailField label={t('fields.mode')} value={t(`modes.${capability.mode}`)} />
          <DetailField
            label={t('fields.enabled')}
            value={t(capability.isEnabled ? 'status.enabled' : 'status.disabled')}
          />
          <DetailField
            label={t('fields.timeout')}
            value={t('units.milliseconds', { value: capability.timeoutMs })}
            mono
          />
          <DetailField label={t('fields.retries')} value={capability.maxRetries} mono />
          <DetailField
            label={t('fields.breakerThreshold')}
            value={capability.breakerThreshold}
            mono
          />
          <DetailField
            label={t('fields.breakerCooldown')}
            value={t('units.seconds', { value: capability.breakerCooldownSeconds })}
            mono
          />
          <DetailField
            label={t('detail.fields.lastVerified')}
            value={capability.lastVerifiedAt ?? t('detail.notVerified')}
            mono={Boolean(capability.lastVerifiedAt)}
          />
        </dl>
      </DetailFieldSet>

      <DetailFieldSet title={t('detail.sections.relatedResources')}>
        <div className="flex flex-wrap gap-2">
          <Link
            href={healthHref}
            className="border-border hover:bg-accent inline-flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm"
          >
            <HugeiconsIcon icon={Activity01Icon} className="size-4" aria-hidden />
            {t('detail.actions.health')}
          </Link>
        </div>
      </DetailFieldSet>

      <DetailActionBar>
        {onEdit && capability.providerId && (
          <Button type="button" onClick={() => onEdit()} className="h-10">
            {t('actions.edit')}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} className="h-10 gap-2 px-4">
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
          {tablesT('close')}
        </Button>
      </DetailActionBar>
    </div>
  );
}
