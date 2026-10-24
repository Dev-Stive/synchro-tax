/**
 * Rôle : Page de vérification. Monte VerifyForm avec challengeId + channel depuis searchParams. Message 'Vérifiez votre email/téléphone'.
 *
 * Dépend de :
 *   - apps/web/components/auth/verify-form.tsx
 *
 * À implémenter :
 *   - export default function VerifyPage({ searchParams })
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
      <h1 className="text-2xl font-semibold">verify</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
