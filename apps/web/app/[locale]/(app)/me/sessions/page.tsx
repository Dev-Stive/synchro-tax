/**
 * Rôle : Sessions actives : liste user_sessions non révoquées, IP tronquée, user_agent lisible, date de création, dernière activité. Bouton 'Révoquer' sur les autres sessions (pas la session courante). Révocation → DELETE /v1/me/user-sessions/{id}.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : user_sessions
 *
 * À implémenter :
 *   - export default async function SessionsPage()
 *
 * À respecter :
 *   - Server Component — la session courante est marquée 'Cette session'.
 *   - Ne jamais exposer token_hash ni IP complète.
 *   - Révocation immédiate : la session devient 401 au prochain appel.
 *
 * Migrations d'origine : 0002_identity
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
      <h1 className="text-2xl font-semibold">sessions</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
// app/[locale]/(app)/me/sessions/page.tsx
import { PageContainer } from '@/components/layout/page-container';
import { PageHeader } from '@/components/layout/page-header';

export default async function SessionsPage() {
  return (
    <PageContainer size="default">
      <PageHeader
        eyebrow="Sécurité"
        title="Mes sessions actives"
        description="Toutes les sessions ouvertes sur votre compte."
      />
      <SessionsTable />
    </PageContainer>
  );
}
