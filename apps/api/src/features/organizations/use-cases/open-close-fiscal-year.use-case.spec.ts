/**
 * Rôle : Tests du cas d'usage `open-close-fiscal-year`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/use-cases/open-close-fiscal-year.use-case.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - describe('Open-close-fiscal-yearUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import { describe, it } from 'vitest';

/** Tests open-close-fiscal-year.use-case.spec. */
describe('open-close-fiscal-year.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
