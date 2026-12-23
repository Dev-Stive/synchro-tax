'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionExchanges } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Journal d’échanges paginé de la connexion indiquée. */
export default function IntegrationConnectionExchangesPage() {
  const { connectionId } = useParams<{ connectionId: string }>();
  const pagination = useIntegrationCursor();
  const query = useIntegrationConnectionExchanges(connectionId, {
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Connexions"
        title="Échanges de la connexion"
        description={`Historique des appels pour la connexion ${connectionId}.`}
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(exchange) => adminPaths.integrationExchangeDetail(exchange.id)}
        emptyMessage="Aucun échange n’est enregistré pour cette connexion."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
