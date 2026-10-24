/**
 * Rôle : Tests du cas d'usage `initiate-payment`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/payments/use-cases/initiate-payment.use-case.ts
 *
 * Ressources DB touchées : payment_providers, payment_attempts, payment_events, payment_receipts
 *
 * À implémenter :
 *   - describe('Initiate-paymentUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0008_payments_links
 */
import { describe, it } from 'vitest';

/** Tests initiate-payment.use-case.spec. */
describe('initiate-payment.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
