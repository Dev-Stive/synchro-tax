'use client';

/**
 * Fiche en lecture seule du catalogue global de types de capacité.
 *
 * Le code transmis à l'overlay est la clé stable du référentiel. La fiche
 * effectue sa propre lecture OpenAPI, présente la catégorie avec son icône
 * sémantique et laisse les opérations de création/modification désactivées :
 * ce catalogue est alimenté par l'administration plateforme et ses seeds.
 *
 * Les états de chargement, erreur et absence de ressource sont explicitement
 * rendus. La fermeture est toujours fournie par le contrat `ResourceOverlay`.
 *
 * @module features/integrations/capability-types/details
 */

import { Cancel01Icon } from '@hugeicons/core-free-icons';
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
import { useIntegrationCapabilityType } from '@/features/integrations/hooks';
import { getCapabilityCategoryPresentation } from './presentation';

/**
 * Charge et présente la définition stable d'un type de capacité.
 *
 * @param props Identifiant-code et callback de fermeture du `ResourceOverlay`.
 * @returns Fiche du référentiel, état de chargement ou erreur explicite.
 */
export function CapabilityTypeDetails({ id, onClose }: ResourceDetailsProps) {
  const t = useTranslations('integrations.capabilityTypes');
  const tablesT = useTranslations('tables');
  const query = useIntegrationCapabilityType(id);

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

  const capabilityType = query.data;
  const presentation = getCapabilityCategoryPresentation(capabilityType.category);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-5">
      <header className="flex min-w-0 items-start gap-3">
        <div
          className={`flex size-11 shrink-0 items-center justify-center rounded-xl border ${presentation.badgeClassName}`}
        >
          <HugeiconsIcon icon={presentation.icon} className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {t('singular')}
          </p>
          <h2 className="break-all text-xl font-semibold">{capabilityType.code}</h2>
          <div className="mt-2">
            <Badge
              variant="outline"
              className={`gap-1.5 rounded-full ${presentation.badgeClassName}`}
            >
              <HugeiconsIcon icon={presentation.icon} className="size-3.5" aria-hidden />
              {capabilityType.category}
            </Badge>
          </div>
        </div>
      </header>

      <DetailFieldSet title={t('detail.sections.definition')}>
        <dl className="space-y-4">
          <DetailField label={t('detail.fields.code')} value={capabilityType.code} mono />
          <DetailField label={t('detail.fields.category')} value={capabilityType.category} />
          <DetailField label={t('detail.fields.description')} value={capabilityType.description} />
        </dl>
      </DetailFieldSet>

      <DetailActionBar>
        <Button type="button" variant="outline" onClick={onClose} className="h-10 gap-2 px-4">
          <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
          {tablesT('close')}
        </Button>
      </DetailActionBar>
    </div>
  );
}
