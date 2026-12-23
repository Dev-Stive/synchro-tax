'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationCapabilityHealth } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** État de santé d’une capacité et de son disjoncteur. */
export default function IntegrationCapabilityHealthDetailPage() {
  const { capabilityId } = useParams<{ capabilityId: string }>();
  const query = useIntegrationCapabilityHealth(capabilityId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Santé"
        title={query.data?.capabilityCode ?? 'État de santé'}
        description="État calculé du disjoncteur et derniers succès ou échecs connus."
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
