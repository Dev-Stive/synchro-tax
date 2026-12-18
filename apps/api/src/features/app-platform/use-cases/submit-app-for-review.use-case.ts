/**
 * Rôle : Cas d'usage `submit-app-for-review` de la feature app-platform. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/app-platform.module.ts
 *
 * Ressources DB touchées : api_scopes, api_rate_limit_policies, app_listings, app_versions, app_credentials, app_installations, app_installation_events, app_access_tokens, oauth_authorization_codes, webhook_topics, webhook_subscriptions, webhook_deliveries, metafield_definitions, metafield_values, extension_points, app_extensions, app_plans, app_subscriptions
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Submit-app-for-reviewInput): Promise<Submit-app-for-reviewResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0020_app_platform
 */
import { Injectable } from '@nestjs/common';

export interface SubmitAppForReviewInput {
  // TODO: champs d'entrée
}

export interface SubmitAppForReviewResult {
  // TODO: champs de sortie
}

/** Cas d'usage `submit-app-for-review` — transaction unique, audit. */
@Injectable()
export class SubmitAppForReviewUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: SubmitAppForReviewInput,
  ): Promise<SubmitAppForReviewResult> {
    throw new Error('Not implemented: submit-app-for-review');
  }
}
