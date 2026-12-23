'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useOrganizationIntegrationSubscription } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Détail d’une souscription accessible depuis le tenant actif. */
export default function OrganizationIntegrationSubscriptionDetailPage() {
  const { organizationId, subscriptionId } = useParams<{
    organizationId: string;
    subscriptionId: string;
  }>();
  const query = useOrganizationIntegrationSubscription(organizationId, subscriptionId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Intégrations · Souscriptions"
        title={query.data?.planName ?? 'Détail de la souscription'}
        description="État, tarif et période d’accès retournés pour l’organisation authentifiée."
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
