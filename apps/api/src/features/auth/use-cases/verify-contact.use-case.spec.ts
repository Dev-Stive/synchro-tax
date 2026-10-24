/**
 * Rôle : Tests du cas d'usage `verify-contact`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/auth/use-cases/verify-contact.use-case.ts
 *
 * Ressources DB touchées : users, user_consents, user_sessions, verification_challenges, devices, mfa_factors, mfa_recovery_codes, ussd_sessions
 *
 * À implémenter :
 *   - describe('Verify-contactUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */
import { describe, it } from 'vitest';

/** Tests verify-contact.use-case.spec. */
describe('verify-contact.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
