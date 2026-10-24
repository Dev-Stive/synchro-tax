/**
 * Rôle : Cas d'usage `dispatch-notifications` de la feature notifications. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/notifications/notifications.module.ts
 *
 * Ressources DB touchées : notifications, notification_deliveries, notification_preferences, message_templates
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Dispatch-notificationsInput): Promise<Dispatch-notificationsResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0009_platform, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface DispatchNotificationsInput {
  // TODO: champs d'entrée
}

export interface DispatchNotificationsResult {
  // TODO: champs de sortie
}

/** Cas d'usage `dispatch-notifications` — transaction unique, audit. */
@Injectable()
export class DispatchNotificationsUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: DispatchNotificationsInput,
  ): Promise<DispatchNotificationsResult> {
    throw new Error('Not implemented: dispatch-notifications');
  }
}
