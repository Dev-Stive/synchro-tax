'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationExchanges } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Journal plateforme des échanges sortants et entrants. */
export default function IntegrationExchangesPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationExchanges({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Échanges"
        description="Consultez les métadonnées des appels enregistrés sans afficher de secrets ni de payload brut."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(exchange) => adminPaths.integrationExchangeDetail(exchange.id)}
        emptyMessage="Aucun échange n’est enregistré."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
