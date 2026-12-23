'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnection } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';

/** Fiche plateforme d’une connexion repérée depuis l’index global. */
export default function IntegrationConnectionDetailPage() {
  const { connectionId } = useParams<{ connectionId: string }>();
  const query = useIntegrationConnection(connectionId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Connexions"
        title={query.data?.label ?? 'Détail de la connexion'}
        description="Configuration de connexion exposée par le contrat public, sans secret ni référence Vault."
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
