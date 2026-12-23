'use client';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { usePlatformIntegrationSubscriptions } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { adminPaths } from '@/lib/constants/routes';

/** Index de supervision plateforme des souscriptions tenant. */
export default function PlatformIntegrationSubscriptionsPage() {
  const pagination = useIntegrationCursor();
  const query = usePlatformIntegrationSubscriptions({
    limit: pagination.limit,
    cursor: pagination.cursor,
  });

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Intégrations"
        title="Souscriptions"
        description="Supervisez les souscriptions des organisations sans modifier leur cycle de vie depuis cette vue."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(subscription) => adminPaths.integrationSubscriptionDetail(subscription.id)}
        emptyMessage="Aucune souscription d’intégration n’est enregistrée."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
