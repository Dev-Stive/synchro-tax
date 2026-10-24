/**
 * Rôle : Page d'inscription. Monte RegisterForm. Metadata : 'Créer un compte — GUC'. Redirige si déjà authentifié.
 *
 * Dépend de :
 *   - apps/web/components/auth/register-form.tsx
 *
 * À implémenter :
 *   - export default function RegisterPage()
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
      <h1 className="text-2xl font-semibold">register</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
