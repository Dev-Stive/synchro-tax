/**
 * Rôle : Mon profil : full_name, email, téléphone, locale, statut MFA. Sections : Identité (édition), Consentements (lecture), Sessions actives (lien), MFA (lien). Charge via /v1/me + /v1/me/user-sessions + /v1/me/mfa-factors.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_sessions, mfa_factors
 *
 * À implémenter :
 *   - export default async function ProfilePage()
 *
 * À respecter :
 *   - Server Component — lecture seule.
 *   - Édition via Server Action ou formulaire client léger.
 *   - Ne jamais afficher password_hash, tokens, ni IP complète.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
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
      <h1 className="text-2xl font-semibold">profile</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
