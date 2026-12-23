'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationPlans } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Index plateforme des plans publiés par fournisseur. */
export default function IntegrationPlansPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationPlans({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Forfaits"
        description="Consultez les plans tarifaires et leurs capacités incluses; le détail conserve l’identifiant du fournisseur parent."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(plan) => adminPaths.integrationProviderPlanDetail(plan.providerId, plan.id)}
        emptyMessage="Aucun forfait d’intégration n’est disponible."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
