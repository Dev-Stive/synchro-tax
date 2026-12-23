'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnections } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Index plateforme des connexions, sans perte de leur rattachement parent. */
export default function IntegrationConnectionsPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationConnections({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Connexions"
        description="Consultez les connexions et leur configuration publique; les secrets ne sont jamais affichés."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(connection) => adminPaths.integrationConnectionDetail(connection.id)}
        emptyMessage="Aucune connexion n’est disponible."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
