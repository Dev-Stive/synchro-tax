/**
 * Rôle : Cas d'usage `record-result` de la feature integrations. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/integrations/integrations.module.ts
 *
 * Ressources DB touchées : integration_providers, integration_connections, integration_capability_types, integration_capabilities, integration_routes, integration_health, integration_exchanges, integration_inbound_events
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Record-resultInput): Promise<Record-resultResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0008_payments_links, 0009_platform, 0015_integration_routing
 */
import { Injectable } from '@nestjs/common';

export interface RecordResultInput {
  // TODO: champs d'entrée
}

export interface RecordResultResult {
  // TODO: champs de sortie
}

/** Cas d'usage `record-result` — transaction unique, audit. */
@Injectable()
export class RecordResultUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: RecordResultInput,
  ): Promise<RecordResultResult> {
    throw new Error('Not implemented: record-result');
  }
}
