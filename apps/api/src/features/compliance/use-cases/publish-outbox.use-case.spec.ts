/**
 * Rôle : Tests du cas d'usage `publish-outbox`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/use-cases/publish-outbox.use-case.ts
 *
 * Ressources DB touchées : audit_events, data_requests, retention_policies, outbox_events, api_idempotency_keys, state_transitions
 *
 * À implémenter :
 *   - describe('Publish-outboxUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0001_foundation, 0009_platform, 0019_channels_security
 */
import { describe, it } from 'vitest';

/** Tests publish-outbox.use-case.spec. */
describe('publish-outbox.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
