/**
 * Rôle : Cas d'usage `record-audit` de la feature compliance. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/compliance.module.ts
 *
 * Ressources DB touchées : audit_events, data_requests, retention_policies, outbox_events, api_idempotency_keys, state_transitions
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Record-auditInput): Promise<Record-auditResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0001_foundation, 0009_platform, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface RecordAuditInput {
  // TODO: champs d'entrée
}

export interface RecordAuditResult {
  // TODO: champs de sortie
}

/** Cas d'usage `record-audit` — transaction unique, audit. */
@Injectable()
export class RecordAuditUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: RecordAuditInput,
  ): Promise<RecordAuditResult> {
    throw new Error('Not implemented: record-audit');
  }
}
