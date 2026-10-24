/**
 * Rôle : Tests du cas d'usage `match-transactions`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/treasury/use-cases/match-transactions.use-case.ts
 *
 * Ressources DB touchées : financial_accounts, account_transactions, import_batches, import_rows
 *
 * À implémenter :
 *   - describe('Match-transactionsUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { describe, it } from 'vitest';

/** Tests match-transactions.use-case.spec. */
describe('match-transactions.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
