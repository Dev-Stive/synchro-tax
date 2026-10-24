/**
 * Rôle : Tests du cas d'usage `generate-obligations`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/tax/use-cases/generate-obligations.use-case.ts
 *
 * Ressources DB touchées : tax_regimes, organization_regime_assignments, tax_obligation_types, tax_rule_sets, tax_rules, tax_rule_test_cases, organization_obligations, tax_calculations, tax_calculation_entries
 *
 * À implémenter :
 *   - describe('Generate-obligationsUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0005_tax_reference, 0007_tax_declarations
 */
import { describe, it } from 'vitest';

/** Tests generate-obligations.use-case.spec. */
describe('generate-obligations.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
