'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationInboundEvents } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Journal plateforme des webhooks entrants, sans payload événementiel brut. */
export default function IntegrationInboundEventsPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationInboundEvents({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Événements entrants"
        description="Suivez la réception et le traitement des webhooks à partir des seuls champs publics."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(event) => adminPaths.integrationInboundEventDetail(event.id)}
        emptyMessage="Aucun événement entrant n’est enregistré."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
