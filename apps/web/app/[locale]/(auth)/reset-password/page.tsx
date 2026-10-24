/**
 * Rôle : Page de récupération de mot de passe. Monte PasswordResetForm. Deux étapes gérées côté client (demande → confirmation).
 *
 * Dépend de :
 *   - apps/web/components/auth/password-reset-form.tsx
 *
 * À implémenter :
 *   - export default function ResetPasswordPage()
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
      <h1 className="text-2xl font-semibold">reset-password</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
