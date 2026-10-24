/**
 * Rôle : Page de challenge MFA. Monte MfaChallengeForm avec factorId + kind depuis searchParams. Redirige si pas de session pending.
 *
 * Dépend de :
 *   - apps/web/components/auth/mfa-challenge-form.tsx
 *
 * À implémenter :
 *   - export default function MfaPage({ searchParams })
 */
/** Page liste — squelette à compléter avec DataTable + filtres + pagination. */
export default async function ListPage({
  searchParams,
}: {
  searchParams: Promise<{ limit?: string; cursor?: string }>;
}) {
  await searchParams;
  return (
    <main className="mx-auto max-w-6xl p-8">
      <h1 className="text-2xl font-semibold">mfa</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
