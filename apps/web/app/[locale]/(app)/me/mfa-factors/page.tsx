import { DemoMfaFactorsPage } from '@/components/auth/demo-user-security';
import { isMockAuthEnabled } from '@/lib/auth/mock-auth';

export default async function MfaFactorsPage({
  searchParams,
}: {
  searchParams: Promise<{ limit?: string; cursor?: string }>;
}) {
  await searchParams;
  if (isMockAuthEnabled()) {
    return <DemoMfaFactorsPage />;
  }

  return (
    <main className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-semibold">Facteurs d authentification</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        Les facteurs seront charges depuis votre compte.
      </p>
    </main>
  );
}
