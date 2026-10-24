/**
 * Rôle : Tests du cas d'usage `dispatch-notifications`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/notifications/use-cases/dispatch-notifications.use-case.ts
 *
 * Ressources DB touchées : notifications, notification_deliveries, notification_preferences, message_templates
 *
 * À implémenter :
 *   - describe('Dispatch-notificationsUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0009_platform, 0019_channels_security
 */
import { describe, it } from 'vitest';

/** Tests dispatch-notifications.use-case.spec. */
describe('dispatch-notifications.use-case.spec', () => {
  it.todo('à implémenter selon le rôle ci-dessus');
});
