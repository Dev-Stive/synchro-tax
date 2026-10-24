/**
 * Rôle : Tests du cas d'usage `finalize-payroll-run`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/payroll/use-cases/finalize-payroll-run.use-case.ts
 *
 * Ressources DB touchées : employees, payroll_runs, payroll_lines
 *
 * À implémenter :
 *   - describe('Finalize-payroll-runUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import { describe, it } from 'vitest';

/** Tests finalize-payroll-run.use-case.spec. */
describe('finalize-payroll-run.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
