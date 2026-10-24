/**
 * Rôle : Page de création de `payment_attempts`. Monte le formulaire.
 *
 * Dépend de :
 *   - apps/web/features/payments/payment-attempts/payment-attempts-form.tsx
 *
 * Ressources DB touchées : payment_attempts
 *
 * À implémenter :
 *   - export default function PaymentAttemptsNewPage()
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
