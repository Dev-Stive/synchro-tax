import { DemoTaxOverview } from '@/components/tax/demo-tax-overview';
import { isMockAuthEnabled, MOCK_ORGANIZATION_ID } from '@/lib/auth/mock-auth';

export default async function TaxPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;

  if (isMockAuthEnabled() && organizationId === MOCK_ORGANIZATION_ID) {
    return <DemoTaxOverview organizationId={organizationId} />;
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 md:px-6">
      <section className="border-border bg-card text-card-foreground rounded-2xl border p-6 shadow-sm md:p-8">
        <p className="text-primary text-sm font-medium">ESPACE FISCAL</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Situation fiscale</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-6">
          Les obligations et calculs fiscaux seront affichés ici lorsque le service fiscal sera
          connecté.
        </p>
      </section>
    </main>
  );
}
