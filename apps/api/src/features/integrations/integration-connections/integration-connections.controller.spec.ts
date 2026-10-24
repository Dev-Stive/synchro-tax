/**
 * Rôle : Tests de contrat du contrôleur `integration_connections`. Vérifie : accès autorisé, refus sans permission (403), isolation entre organisations (404 pour autre org), traduction des codes PostgreSQL (23505→409, 23503→422). Mocks des guards via TestingModule.overrideGuard.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integration-connections/integration-connections.controller.ts
 *
 * Ressources DB touchées : integration_connections
 *
 * À implémenter :
 *   - describe('IntegrationConnectionsController', () => ...)
 *   - it('refuse sans session (401)')
 *   - it('refuse sans permission (403)')
 *   - it('liste les lignes de l\'organisation courante')
 *   - it('ne renvoie pas les lignes d\'une autre organisation (404)')
 *   - it('traduit 23505 (unique) en 409')
 *   - it('traduit 23503 (fk) en 422')
 *   - it('accepte une clé Idempotency-Key et dédoublonne')
 *
 * À respecter :
 *   - TestingModule avec overrideGuard(SessionGuard) et overrideGuard(PermissionsGuard).
 *   - Base de test seedée via withTenant + fixtures partagées.
 *   - Ne jamais dépendre d'un vrai réseau (mock fetch si intégration).
 *
 * Migrations d'origine : 0008_payments_links
 */
import { describe, it } from 'vitest';

/** Tests integration-connections.controller.spec. */
describe('integration-connections.controller.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
