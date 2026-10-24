/**
 * Rôle : Tests du cas d'usage `post-journal-entry`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/ledger/use-cases/post-journal-entry.use-case.ts
 *
 * Ressources DB touchées : account_plans, ledger_accounts, accounting_category_accounts, journals, journal_entries, journal_lines
 *
 * À implémenter :
 *   - describe('Post-journal-entryUseCase', () => ...)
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

/** Tests post-journal-entry.use-case.spec. */
describe('post-journal-entry.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
