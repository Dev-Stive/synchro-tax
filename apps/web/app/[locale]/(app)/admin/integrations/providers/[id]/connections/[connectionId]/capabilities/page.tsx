'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionCapabilities } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Capacités liées à la connexion et au fournisseur présents dans le chemin. */
export default function ConnectionCapabilitiesPage() {
  const { id: providerId, connectionId } = useParams<{
    id: string;
    connectionId: string;
  }>();
  const pagination = useIntegrationCursor();
  const query = useIntegrationConnectionCapabilities(providerId, connectionId, {
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Connexions"
        title="Capacités de la connexion"
        description="Liste des capacités après vérification des deux ressources parentes."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(capability) =>
          adminPaths.integrationProviderCapabilityDetail(providerId, connectionId, capability.id)
        }
        emptyMessage="Aucune capacité n’est configurée sur cette connexion."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
