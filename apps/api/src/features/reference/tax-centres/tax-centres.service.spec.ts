/**
 * Rôle : Tests unitaires du service `tax_centres`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/tax-centres/tax-centres.service.ts
 *
 * Ressources DB touchées : tax_centres
 *
 * À implémenter :
 *   - describe('TaxCentresService', () => ...)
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
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { describe, it } from 'vitest';

/** Tests tax-centres.service.spec. */
describe('tax-centres.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
