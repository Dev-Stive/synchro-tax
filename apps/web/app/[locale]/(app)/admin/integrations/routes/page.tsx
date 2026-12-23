'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { usePlatformIntegrationRoutes } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Routage plateforme et pays, sans mélanger les routes de tenant. */
export default function PlatformIntegrationRoutesPage() {
  const pagination = useIntegrationCursor();
  const query = usePlatformIntegrationRoutes({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Routes plateforme"
        description="Consultez les routes globales et pays qui orientent les capacités vers leurs connecteurs."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(route) => adminPaths.integrationRouteDetail(route.id)}
        emptyMessage="Aucune route plateforme ou pays n’est disponible."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
