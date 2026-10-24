/**
 * Rôle : Page de création de `integration_connections`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/integrations/integration-connections/integration-connections-form.tsx
 *
 * Ressources DB touchées : integration_connections
 *
 * À implémenter :
 *   - export default function IntegrationConnectionsNewPage()
 *
 * À respecter :
 *   - Le formulaire valide côté client pour l'UX, mais le serveur reste l'autorité finale.
 *
 * Migrations d'origine : 0008_payments_links
 */
/** Page création — squelette à compléter avec le formulaire réel. */
export default function NewPage() {
  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Nouveau — new</h1>
      <p className="text-muted-foreground text-sm">Formulaire à implémenter.</p>
    </main>
  );
}
