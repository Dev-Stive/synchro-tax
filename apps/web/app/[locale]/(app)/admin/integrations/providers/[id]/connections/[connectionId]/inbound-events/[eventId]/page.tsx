'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionInboundEvent } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Webhook entrant contrôlé sous la connexion parente. */
export default function ConnectionInboundEventDetailPage() {
  const { connectionId, eventId } = useParams<{
    connectionId: string;
    eventId: string;
  }>();
  const query = useIntegrationConnectionInboundEvent(connectionId, eventId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Événements entrants"
        title={`Événement ${eventId}`}
        description="Détail du traitement et de la validation de signature sans exposer le payload."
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
