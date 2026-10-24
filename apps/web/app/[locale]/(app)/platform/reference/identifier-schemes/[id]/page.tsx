/**
 * Rôle : Page détail de `identifier_schemes`. Affiche la ligne, son historique (audit_timeline) et les actions autorisées selon les permissions.
 *
 * Dépend de :
 *   - apps/web/features/reference/identifier-schemes/api.ts
 *   - apps/web/components/common/audit-timeline.tsx
 *
 * Ressources DB touchées : identifier_schemes
 *
 * À implémenter :
 *   - export default async function IdentifierSchemesDetailPage({ params })
 *
 * À respecter :
 *   - Vérifier côté serveur que l'utilisateur a bien accès à cette ressource.
 *   - Afficher Not Found si la ressource n'existe pas OU n'est pas accessible (ne jamais révéler l'existence).
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
/**
 * Page détail — squelette.
 * À compléter avec les sections réelles + audit timeline.
 */
export default async function DetailPage({
  params,
}: {
  params: Promise<{ locale: string; organizationId?: string; id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-semibold">Détail</h1>
      <p className="text-muted-foreground text-sm">ID : {id} — À implémenter.</p>
    </main>
  );
}
