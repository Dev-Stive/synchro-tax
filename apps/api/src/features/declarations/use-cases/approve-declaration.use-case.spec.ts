/**
 * Rôle : Tests du cas d'usage `approve-declaration`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/use-cases/approve-declaration.use-case.ts
 *
 * Ressources DB touchées : declaration_cases, declaration_events, declaration_review_flags
 *
 * À implémenter :
 *   - describe('Approve-declarationUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0007_tax_declarations, 0016_declarations_advanced
 */
import { describe, it } from 'vitest';

/** Tests approve-declaration.use-case.spec. */
describe('approve-declaration.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
