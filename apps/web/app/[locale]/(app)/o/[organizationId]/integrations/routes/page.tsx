'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useOrganizationIntegrationRoutes } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { orgPaths } from '@/lib/constants/routes';

/** Liste des routes de l’organisation active; l’API déduit le tenant de session. */
export default function OrganizationIntegrationRoutesPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const pagination = useIntegrationCursor();
  const query = useOrganizationIntegrationRoutes(organizationId, {
    limit: pagination.limit,
    cursor: pagination.cursor,
  });
  const organization = orgPaths(organizationId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Intégrations · Organisation"
        title="Routes organisationnelles"
        description="Les résultats sont limités au tenant authentifié; l’identifiant d’organisation ne part pas dans la requête."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(route) => organization.integrationRouteDetail(route.id)}
        emptyMessage="Aucune route n’est configurée pour cette organisation."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
