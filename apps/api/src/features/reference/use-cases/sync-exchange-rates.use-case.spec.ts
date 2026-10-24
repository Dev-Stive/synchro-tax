/**
 * Rôle : Tests du cas d'usage `sync-exchange-rates`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/reference/use-cases/sync-exchange-rates.use-case.ts
 *
 * Ressources DB touchées : countries, locales, currencies, exchange_rates, tax_authorities, tax_centres, identifier_schemes
 *
 * À implémenter :
 *   - describe('Sync-exchange-ratesUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry, 0014_multicurrency
 */
import { describe, it } from 'vitest';

/** Tests sync-exchange-rates.use-case.spec. */
describe('sync-exchange-rates.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
