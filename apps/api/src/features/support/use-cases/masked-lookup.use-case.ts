/**
 * Rôle : Cas d'usage `masked-lookup` de la feature support. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/support/support.module.ts
 *
 * Ressources DB touchées : support_tickets, support_ticket_messages
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Masked-lookupInput): Promise<Masked-lookupResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0009_platform
 */
import { Injectable } from '@nestjs/common';

export interface MaskedLookupInput {
  // TODO: champs d'entrée
}

export interface MaskedLookupResult {
  // TODO: champs de sortie
}

/** Cas d'usage `masked-lookup` — transaction unique, audit. */
@Injectable()
export class MaskedLookupUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: MaskedLookupInput,
  ): Promise<MaskedLookupResult> {
    throw new Error('Not implemented: masked-lookup');
  }
}
