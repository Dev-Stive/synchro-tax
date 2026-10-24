/**
 * Rôle : Tests unitaires du service `tax_rules`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rules/tax-rules.service.ts
 *
 * Ressources DB touchées : tax_rules
 *
 * À implémenter :
 *   - describe('TaxRulesService', () => ...)
 *   - it('appelle repository.findById avec ctx et id')
 *   - it('propage les erreurs de contrainte telles quelles')
 *   - it('ne mute pas le contexte si l\'opération échoue')
 *   - it('valide les DTO avant d\'appeler le repository')
 *
 * À respecter :
 *   - Repository mocké via vi.fn() — aucune connexion DB.
 *   - Un service ne fait jamais de SQL : toute requête passe par le dépôt.
 *   - Coverage minimum 80% des branches.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { describe, it } from 'vitest';

/** Tests tax-rules.service.spec. */
describe('tax-rules.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
