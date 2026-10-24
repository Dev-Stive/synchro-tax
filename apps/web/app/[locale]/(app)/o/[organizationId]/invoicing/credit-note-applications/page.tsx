/**
 * Rôle : Page liste de `credit_note_applications`. Affiche ResourceTable avec colonnes traduites, filtres, pagination curseur, états chargement/vide/erreur/accès refusé. Bouton 'Créer' si permission accordée.
 *
 * Dépend de :
 *   - apps/web/features/invoicing/credit-note-applications/columns.tsx
 *   - apps/web/features/invoicing/credit-note-applications/api.ts
 *
 * Ressources DB touchées : credit_note_applications
 *
 * À implémenter :
 *   - export default async function CreditNoteApplicationsListPage({ params, searchParams })
 *
 * À respecter :
 *   - Server Component — passe par features/{fk}/{k}/api.ts.
 *   - Toute vérification d'autorisation réelle est côté serveur.
 *   - PermissionGate côté client = UX uniquement, pas sécurité.
 *
 * Migrations d'origine : 0018_commerce_payroll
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
      <h1 className="text-2xl font-semibold">credit-note-applications</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
