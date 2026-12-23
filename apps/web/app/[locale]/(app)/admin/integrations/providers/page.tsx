'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationProviders } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Catalogue plateforme des fournisseurs d’intégration. */
export default function IntegrationProvidersPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationProviders({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Fournisseurs"
        description="Consultez les fournisseurs, leurs domaines et les éléments de vérification disponibles."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(provider) => adminPaths.integrationProviderDetail(provider.id)}
        emptyMessage="Aucun fournisseur d’intégration n’est disponible."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
