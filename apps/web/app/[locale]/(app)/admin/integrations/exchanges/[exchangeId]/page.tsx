'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationExchange } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Fiche d’un échange journalisé, limitée aux métadonnées publiques. */
export default function IntegrationExchangeDetailPage() {
  const { exchangeId } = useParams<{ exchangeId: string }>();
  const query = useIntegrationExchange(exchangeId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Échanges"
        title={`Échange ${exchangeId}`}
        description="Détails de l’opération et de son résultat; aucun payload ou secret n’est affiché."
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
