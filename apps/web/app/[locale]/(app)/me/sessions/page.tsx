import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';

export default function SessionsPage() {
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Sécurité"
        title="Mes sessions actives"
        description="Toutes les sessions ouvertes sur votre compte."
      />
      <p className="text-muted-foreground text-sm">
        La gestion détaillée des sessions sera disponible ici.
      </p>
    </PageContainer>
  );
}
