'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { usePlatformIntegrationRoute } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Fiche d’une route plateforme ou pays. */
export default function PlatformIntegrationRouteDetailPage() {
  const { routeId } = useParams<{ routeId: string }>();
  const query = usePlatformIntegrationRoute(routeId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Routes plateforme"
        title={query.data?.capabilityCode ?? 'Détail de la route'}
        description="Règles de routage globales ou pays exposées pour consultation."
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
