/**
 * Rôle : Tests unitaires du service `exchange_rates`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/exchange-rates/exchange-rates.service.ts
 *
 * Ressources DB touchées : exchange_rates
 *
 * À implémenter :
 *   - describe('ExchangeRatesService', () => ...)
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
 * Migrations d'origine : 0014_multicurrency
 */
import { describe, it } from 'vitest';

/** Tests exchange-rates.service.spec. */
describe('exchange-rates.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
