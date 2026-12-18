/**
 * Rôle : Page de création de `business_parties`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/accounting/business-parties/business-parties-form.tsx
 *
 * Ressources DB touchées : business_parties
 *
 * À implémenter :
 *   - export default function BusinessPartiesNewPage()
 *
 * À respecter :
 *   - Le formulaire valide côté client pour l'UX, mais le serveur reste l'autorité finale.
 *
 * Migrations d'origine : 0004_accounting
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
