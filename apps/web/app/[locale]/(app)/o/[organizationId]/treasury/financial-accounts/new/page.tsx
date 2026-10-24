/**
 * Rôle : Page de création de `financial_accounts`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/treasury/financial-accounts/financial-accounts-form.tsx
 *
 * Ressources DB touchées : financial_accounts
 *
 * À implémenter :
 *   - export default function FinancialAccountsNewPage()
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
