/**
 * Rôle : Page liste de `support_ticket_messages`. Affiche ResourceTable avec colonnes traduites, filtres, pagination curseur, états chargement/vide/erreur/accès refusé. Bouton 'Créer' si permission accordée.
 *
 * Dépend de :
 *   - apps/web/features/support/support-ticket-messages/columns.tsx
 *   - apps/web/features/support/support-ticket-messages/api.ts
 *
 * Ressources DB touchées : support_ticket_messages
 *
 * À implémenter :
 *   - export default async function SupportTicketMessagesListPage({ params, searchParams })
 *
 * À respecter :
 *   - Server Component — passe par features/{fk}/{k}/api.ts.
 *   - Toute vérification d'autorisation réelle est côté serveur.
 *   - PermissionGate côté client = UX uniquement, pas sécurité.
 *
 * Migrations d'origine : 0009_platform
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
      <h1 className="text-2xl font-semibold">support-ticket-messages</h1>
      <p className="text-muted-foreground text-sm">Liste à implémenter.</p>
    </main>
  );
}
