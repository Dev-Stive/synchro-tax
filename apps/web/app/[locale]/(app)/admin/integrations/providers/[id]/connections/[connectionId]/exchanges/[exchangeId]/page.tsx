'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionExchange } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Échange vérifié sous la connexion parente indiquée dans l’URL. */
export default function ConnectionExchangeDetailPage() {
  const { connectionId, exchangeId } = useParams<{
    connectionId: string;
    exchangeId: string;
  }>();
  const query = useIntegrationConnectionExchange(connectionId, exchangeId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Échanges"
        title={`Échange ${exchangeId}`}
        description="Détail d’un appel récupéré à travers sa connexion parente."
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
