/**
 * Rôle : Cas d'usage `handle-provider-webhook` de la feature payments. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/payments/payments.module.ts
 *
 * Ressources DB touchées : payment_providers, payment_attempts, payment_events, payment_receipts
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Handle-provider-webhookInput): Promise<Handle-provider-webhookResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0008_payments_links
 */
import { Injectable } from '@nestjs/common';

export interface HandleProviderWebhookInput {
  // TODO: champs d'entrée
}

export interface HandleProviderWebhookResult {
  // TODO: champs de sortie
}

/** Cas d'usage `handle-provider-webhook` — transaction unique, audit. */
@Injectable()
export class HandleProviderWebhookUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: HandleProviderWebhookInput,
  ): Promise<HandleProviderWebhookResult> {
    throw new Error('Not implemented: handle-provider-webhook');
  }
}
