/**
 * Rôle : Cas d'usage `open-ticket` de la feature support. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/support/support.module.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Open-ticketInput): Promise<Open-ticketResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0009_platform
 */
import { Injectable } from '@nestjs/common';

export interface OpenTicketInput {
  // TODO: champs d'entrée
}

export interface OpenTicketResult {
  // TODO: champs de sortie
}

/** Cas d'usage `open-ticket` — transaction unique, audit. */
@Injectable()
export class OpenTicketUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: OpenTicketInput,
  ): Promise<OpenTicketResult> {
    throw new Error('Not implemented: open-ticket');
  }
}
