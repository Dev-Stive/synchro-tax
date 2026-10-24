/**
 * Rôle : Tests du cas d'usage `resolve-permissions`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/use-cases/resolve-permissions.use-case.ts
 *
 * Ressources DB touchées : roles, permissions, role_permissions, platform_role_assignments
 *
 * À implémenter :
 *   - describe('Resolve-permissionsUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { describe, it } from 'vitest';

/** Tests resolve-permissions.use-case.spec. */
describe('resolve-permissions.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
