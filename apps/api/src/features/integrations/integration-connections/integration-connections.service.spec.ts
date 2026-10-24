/**
 * Rôle : Tests unitaires du service `integration_connections`. Repository mocké via vi.fn(). Vérifie les règles d'application sans DB : validation, mapping, appel du dépôt avec le bon contexte, propagation des erreurs de contrainte.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integration-connections/integration-connections.service.ts
 *
 * Ressources DB touchées : integration_connections
 *
 * À implémenter :
 *   - describe('IntegrationConnectionsService', () => ...)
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
 * Migrations d'origine : 0008_payments_links
 */
import { describe, it } from 'vitest';

/** Tests integration-connections.service.spec. */
describe('integration-connections.service.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
