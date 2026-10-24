/**
 * Rôle : Cas d'usage `purge-expired` de la feature compliance. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/compliance.module.ts
 *
 * Ressources DB touchées : audit_events, data_requests, retention_policies, outbox_events, api_idempotency_keys, state_transitions
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Purge-expiredInput): Promise<Purge-expiredResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0001_foundation, 0009_platform, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface PurgeExpiredInput {
  // TODO: champs d'entrée
}

export interface PurgeExpiredResult {
  // TODO: champs de sortie
}

/** Cas d'usage `purge-expired` — transaction unique, audit. */
@Injectable()
export class PurgeExpiredUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: PurgeExpiredInput,
  ): Promise<PurgeExpiredResult> {
    throw new Error('Not implemented: purge-expired');
  }
}
