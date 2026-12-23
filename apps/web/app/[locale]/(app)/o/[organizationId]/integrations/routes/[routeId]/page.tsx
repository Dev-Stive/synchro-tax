'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useOrganizationIntegrationRoute } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Détail d’une route organisationnelle pour le tenant issu du contexte de session. */
export default function OrganizationIntegrationRouteDetailPage() {
  const { organizationId, routeId } = useParams<{
    organizationId: string;
    routeId: string;
  }>();
  const query = useOrganizationIntegrationRoute(organizationId, routeId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Intégrations · Routes organisationnelles"
        title={query.data?.capabilityCode ?? 'Détail de la route'}
        description="Cette ressource est chargée dans le contexte de l’organisation active."
      />
      <IntegrationRecordDetails
        value={query.data}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
