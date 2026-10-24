/**
 * Rôle : Page de création de `accounting_category_accounts`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/ledger/accounting-category-accounts/accounting-category-accounts-form.tsx
 *
 * Ressources DB touchées : accounting_category_accounts
 *
 * À implémenter :
 *   - export default function AccountingCategoryAccountsNewPage()
 *
 * À respecter :
 *   - Le formulaire valide côté client pour l'UX, mais le serveur reste l'autorité finale.
 *
 * Migrations d'origine : 0017_treasury_ledger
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
