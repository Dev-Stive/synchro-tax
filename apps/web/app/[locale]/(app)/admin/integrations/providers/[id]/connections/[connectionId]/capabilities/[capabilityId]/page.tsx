'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationConnectionCapability } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';
import { Link } from '@/i18n/navigation';
import { adminPaths } from '@/lib/constants/routes';

/** Fiche de capacité strictement scellée sous son fournisseur et sa connexion. */
export default function ConnectionCapabilityDetailPage() {
  const {
    id: providerId,
    connectionId,
    capabilityId,
  } = useParams<{
    id: string;
    connectionId: string;
    capabilityId: string;
  }>();
  const query = useIntegrationConnectionCapability(providerId, connectionId, capabilityId);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Capacités"
        title={query.data?.capabilityCode ?? 'Détail de la capacité'}
        description="Configuration de la capacité et état de santé associé."
      />
      <nav className="mb-6">
        <Link
          className="text-primary text-sm underline"
          href={adminPaths.integrationCapabilityHealth(providerId, connectionId, capabilityId)}
        >
          Consulter l’état de santé
        </Link>
      </nav>
      <IntegrationRecordDetails
        value={query.data}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
      />
    </PageContainer>
  );
}
