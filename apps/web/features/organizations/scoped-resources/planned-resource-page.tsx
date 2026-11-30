'use client';

import { useTranslations } from 'next-intl';
import { HugeiconsIcon } from '@hugeicons/react';

import { ErrorState } from '@/components/common/error-state';
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader, PageHeaderValue } from '@/components/layout/page-header';
import { RouteLoadingState } from '@/components/layout/route-loading-state';
import { usePlatformOrganization } from '@/features/organizations/hooks/use-platform';
import {
  findOrganizationResourceGroup,
  type OrganizationResourceGroupKey,
  type OrganizationResourceId,
} from '@/features/organizations/organizations/scoped-resource-catalog';

/**
 * En-tête et conteneur initial d'une ressource sans lecture plateforme.
 *
 * TODO(feature): pour chaque ressource déclarée dans le catalogue, brancher
 * la lecture plateforme autorisée et les composants de `group.feature` à la
 * place de l'avis central. Ne pas appeler les routes réservées aux membres.
 */
export interface OrganizationPlannedScopedResourcePageProps {
  /** Identifiant de l'organisation consultée. */
  organizationId: string;
  /** Ressource d'organisation affichée par la route préparée. */
  resourceId: OrganizationResourceId;
  /** Groupe fonctionnel qui fournit les libellés et la feature cible. */
  groupKey: OrganizationResourceGroupKey;
}

/**
 * Affiche l'identité de l'organisation et l'état d'attente de la ressource.
 *
 * @param props Identifiants issus du registre des parcours organisationnels.
 * @returns Une page préparée, sans appel à un endpoint métier membre.
 */
export function OrganizationPlannedScopedResourcePage({
  organizationId,
  resourceId,
  groupKey,
}: OrganizationPlannedScopedResourcePageProps) {
  const t = useTranslations('admin.organizationAudits.scopedResourceCatalog');
  const organizationT = useTranslations('admin.organizationAudits.organizations.detail');
  const organization = usePlatformOrganization(organizationId);
  const group = findOrganizationResourceGroup(groupKey);

  if (!group) {
    throw new Error(`Groupe de ressource inconnu : ${groupKey}`);
  }

  const title = t(`resources.${resourceId}.title`);

  if (organization.isPending) {
    return (
      <PageContainer as="main" size="wide">
        <RouteLoadingState
          variant="centered"
          label={t('loading')}
          description={t('loadingDescription')}
        />
      </PageContainer>
    );
  }

  if (organization.isError || !organization.data) {
    return (
      <PageContainer as="main" size="wide">
        <ErrorState
          error={organization.error ?? organizationT('loadError')}
          title={organizationT('loadError')}
          onRetry={() => void organization.refetch()}
          isPending={organization.isFetching}
        />
      </PageContainer>
    );
  }

  const organizationName = organization.data.tradeName || organization.data.legalName;

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow={t(`groups.${groupKey}.title`)}
        eyebrowIcon={group.icon}
        title={
          <span className="inline-flex flex-wrap items-baseline gap-2">
            {title}
            <span className="text-muted-foreground" aria-hidden>
              ·
            </span>
            <PageHeaderValue>{organizationName}</PageHeaderValue>
          </span>
        }
        description={t('page.description', { resource: title })}
      />

      <section
        aria-label={t('page.contentLabel', { resource: title })}
        className="bg-muted/30 text-muted-foreground flex min-h-48 items-center justify-center rounded-lg border border-dashed p-6 text-center"
      >
        <div className="max-w-2xl space-y-2">
          <HugeiconsIcon icon={group.icon} className="text-primary mx-auto size-6" aria-hidden />
          <h2 className="text-foreground text-sm font-semibold">
            {t('page.contentTitle', { resource: title })}
          </h2>
          <p className="text-sm">{t('page.contentPending')}</p>
        </div>
      </section>
    </PageContainer>
  );
}
