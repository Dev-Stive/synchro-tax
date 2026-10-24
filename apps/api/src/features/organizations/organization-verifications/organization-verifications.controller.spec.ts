/**
 * Rôle : Tests de contrat du contrôleur `organization_verifications`. Vérifie : accès autorisé, refus sans permission (403), isolation entre organisations (404 pour autre org), traduction des codes PostgreSQL (23505→409, 23503→422). Mocks des guards via TestingModule.overrideGuard.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organization-verifications/organization-verifications.controller.ts
 *
 * Ressources DB touchées : organization_verifications
 *
 * À implémenter :
 *   - describe('OrganizationVerificationsController', () => ...)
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
 * Migrations d'origine : 0003_organizations_access
 */
import { describe, it } from 'vitest';

/** Tests organization-verifications.controller.spec. */
describe('organization-verifications.controller.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
