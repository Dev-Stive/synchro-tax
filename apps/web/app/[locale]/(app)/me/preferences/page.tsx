/**
 * Rôle : Préférences : thème (clair/sombre/système), langue, canaux de notification par type d'événement. Utilise POST /v1/me/preferences + PATCH /v1/me.
 *
 * Dépend de :
 *   - apps/web/features/notifications/api/api.ts
 *   - apps/web/providers/theme-provider.tsx
 *
 * Ressources DB touchées : notification_preferences, users
 *
 * À implémenter :
 *   - export default async function PreferencesPage()
 *
 * À respecter :
 *   - Server Component + îlot client pour le form.
 *   - Le thème est géré par next-themes (déjà monté).
 *   - Le thème clair est le thème initial; le choix explicite de l'utilisateur reste respecté.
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
      <h1 className="text-2xl font-semibold">preferences</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
