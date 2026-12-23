'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationCapabilityHealth } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Santé d’une capacité consultée dans son chemin parent complet. */
export default function IntegrationCapabilityHealthPage() {
  const { capabilityId } = useParams<{ capabilityId: string }>();
  const query = useIntegrationCapabilityHealth(capabilityId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Santé"
        title={query.data?.capabilityCode ?? 'État de santé'}
        description="État calculé du disjoncteur associé à la capacité de cette connexion."
      />
      <IntegrationRecordDetails
        value={query.data}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
