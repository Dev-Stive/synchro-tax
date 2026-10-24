/**
 * Rôle : Tests de contrat du contrôleur `app_installation_events`. Vérifie : accès autorisé, refus sans permission (403), isolation entre organisations (404 pour autre org), traduction des codes PostgreSQL (23505→409, 23503→422). Mocks des guards via TestingModule.overrideGuard.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/app-installation-events/app-installation-events.controller.ts
 *
 * Ressources DB touchées : app_installation_events
 *
 * À implémenter :
 *   - describe('AppInstallationEventsController', () => ...)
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
 * Migrations d'origine : 0020_app_platform
 */
import { describe, it } from 'vitest';

/** Tests app-installation-events.controller.spec. */
describe('app-installation-events.controller.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
