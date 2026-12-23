'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationHealth } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** État des disjoncteurs et historique de santé calculé par l’API. */
export default function IntegrationHealthPage() {
  const pagination = useIntegrationCursor();
  const query = useIntegrationHealth({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Santé des capacités"
        description="Suivez les états de disjoncteur et les derniers résultats de vérification exposés par l’API."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(health) => adminPaths.integrationHealthDetail(health.capabilityId)}
        emptyMessage="Aucun état de santé n’est enregistré."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
