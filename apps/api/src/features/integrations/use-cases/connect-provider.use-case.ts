/**
 * Rôle : Cas d'usage `connect-provider` de la feature integrations. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integrations.module.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capability_types, integration_capabilities, integration_routes, integration_health, integration_exchanges, integration_inbound_events
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Connect-providerInput): Promise<Connect-providerResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
import { Injectable } from '@nestjs/common';

export interface ConnectProviderInput {
  // TODO: champs d'entrée
}

export interface ConnectProviderResult {
  // TODO: champs de sortie
}

/** Cas d'usage `connect-provider` — transaction unique, audit. */
@Injectable()
export class ConnectProviderUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: ConnectProviderInput,
  ): Promise<ConnectProviderResult> {
    throw new Error('Not implemented: connect-provider');
  }
}
