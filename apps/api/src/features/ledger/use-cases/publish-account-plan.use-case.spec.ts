/**
 * Rôle : Tests du cas d'usage `publish-account-plan`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/use-cases/publish-account-plan.use-case.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - describe('Publish-account-planUseCase', () => ...)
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

/** Tests publish-account-plan.use-case.spec. */
describe('publish-account-plan.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
