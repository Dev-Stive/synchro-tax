/**
 * Rôle : Tests du cas d'usage `resolve-route`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/use-cases/resolve-route.use-case.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capability_types, integration_capabilities, integration_routes, integration_health, integration_exchanges, integration_inbound_events
 *
 * À implémenter :
 *   - describe('Resolve-routeUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
import { describe, it } from 'vitest';

/** Tests resolve-route.use-case.spec. */
describe('resolve-route.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
