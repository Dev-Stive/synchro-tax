'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationInboundEvent } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Fiche d’un webhook entrant sans accès au payload brut. */
export default function IntegrationInboundEventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const query = useIntegrationInboundEvent(eventId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Événements entrants"
        title={`Événement ${eventId}`}
        description="État de signature et de traitement exposé sans révéler le corps du webhook."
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
