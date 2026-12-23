'use client';

import { useParams } from 'next/navigation';

import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';
import { useIntegrationProvider } from '@/features/integrations/hooks';
import { IntegrationRecordDetails } from '@/features/integrations/ui/resource-records';
import { Link } from '@/i18n/navigation';
import { adminPaths } from '@/lib/constants/routes';

/** Fiche d’un fournisseur avec accès à ses plans et connexions. */
export default function IntegrationProviderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const query = useIntegrationProvider(id);

  return (
    <PageContainer as="main" size="wide">
      <PageHeader
        eyebrow="Administration · Fournisseurs"
        title={query.data?.name ?? 'Détail du fournisseur'}
        description="Configuration éditoriale publique et informations de preuve du fournisseur."
      />
      <nav className="mb-6 flex flex-wrap gap-3" aria-label="Ressources du fournisseur">
        <Link
          className="text-primary text-sm underline"
          href={adminPaths.integrationProviderConnections(id)}
        >
          Connexions
        </Link>
        <Link
          className="text-primary text-sm underline"
          href={adminPaths.integrationProviderPlans(id)}
        >
          Forfaits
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
