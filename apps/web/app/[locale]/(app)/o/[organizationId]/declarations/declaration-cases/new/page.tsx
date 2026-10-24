/**
 * Rôle : Page de création de `declaration_cases`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/declarations/declaration-cases/declaration-cases-form.tsx
 *
 * Ressources DB touchées : declaration_cases
 *
 * À implémenter :
 *   - export default function DeclarationCasesNewPage()
 *
 * À respecter :
 *   - Le formulaire valide côté client pour l'UX, mais le serveur reste l'autorité finale.
 *
 * Migrations d'origine : 0007_tax_declarations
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
