/**
 * Rôle : Cas d'usage `open-close-fiscal-year` de la feature organizations. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/organizations.module.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Open-close-fiscal-yearInput): Promise<Open-close-fiscal-yearResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import { Injectable } from '@nestjs/common';

export interface OpenCloseFiscalYearInput {
  // TODO: champs d'entrée
}

export interface OpenCloseFiscalYearResult {
  // TODO: champs de sortie
}

/** Cas d'usage `open-close-fiscal-year` — transaction unique, audit. */
@Injectable()
export class OpenCloseFiscalYearUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: OpenCloseFiscalYearInput,
  ): Promise<OpenCloseFiscalYearResult> {
    throw new Error('Not implemented: open-close-fiscal-year');
  }
}
