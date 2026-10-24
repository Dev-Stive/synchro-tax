/**
 * Rôle : Page de connexion. Monte LoginForm. Metadata : 'Connexion — GUC'. Redirige vers /fr/o/{org}/dashboard si déjà authentifié.
 *
 * Dépend de :
 *   - apps/web/components/auth/login-form.tsx
 *
 * À implémenter :
 *   - export default function LoginPage()
 *   - export const metadata: Metadata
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
      <h1 className="text-2xl font-semibold">login</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
