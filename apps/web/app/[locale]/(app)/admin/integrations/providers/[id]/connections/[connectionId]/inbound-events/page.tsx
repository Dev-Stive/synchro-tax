'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionInboundEvents } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Événements entrants rattachés à la connexion indiquée. */
export default function IntegrationConnectionInboundEventsPage() {
  const { connectionId } = useParams<{ connectionId: string }>();
  const pagination = useIntegrationCursor();
  const query = useIntegrationConnectionInboundEvents(connectionId, {
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Connexions"
        title="Événements entrants de la connexion"
        description={`Historique des webhooks reçus par la connexion ${connectionId}; les payloads restent masqués.`}
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(event) => adminPaths.integrationInboundEventDetail(event.id)}
        emptyMessage="Aucun événement entrant n’est enregistré pour cette connexion."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
