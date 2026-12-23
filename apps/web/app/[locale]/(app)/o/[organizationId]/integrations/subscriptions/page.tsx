'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useOrganizationIntegrationSubscriptions } from '@/features/integrations/hooks';
import {
  IntegrationRecordCollection,
  useIntegrationCursor,
} from '@/features/integrations/ui/resource-records';
import { orgPaths } from '@/lib/constants/routes';

/** Liste tenant des souscriptions; l’organisation ne vient jamais du corps HTTP. */
export default function OrganizationIntegrationSubscriptionsPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const pagination = useIntegrationCursor();
  const query = useOrganizationIntegrationSubscriptions(organizationId, {
    limit: pagination.limit,
    cursor: pagination.cursor,
  });
  const organization = orgPaths(organizationId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Intégrations · Organisation"
        title="Souscriptions"
        description="Consultez les souscriptions et leur cycle de paiement pour l’organisation active."
      />
      <IntegrationRecordCollection
        items={query.data?.items ?? []}
        nextCursor={query.data?.nextCursor ?? null}
        hasPrevious={pagination.hasPrevious}
        onNext={pagination.next}
        onPrevious={pagination.previous}
        getHref={(subscription) => organization.integrationSubscriptionDetail(subscription.id)}
        emptyMessage="Aucune souscription d’intégration n’est enregistrée."
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
