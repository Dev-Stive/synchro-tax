'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { usePlatformIntegrationSubscription } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Fiche de supervision plateforme d’une souscription organisationnelle. */
export default function PlatformIntegrationSubscriptionDetailPage() {
  const { subscriptionId } = useParams<{ subscriptionId: string }>();
  const query = usePlatformIntegrationSubscription(subscriptionId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Souscriptions"
        title={query.data?.planName ?? 'Détail de la souscription'}
        description="Vue de supervision en lecture seule du cycle de souscription du tenant."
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
