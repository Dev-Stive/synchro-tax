/**
 * Rôle : Cas d'usage `resolve-permissions` de la feature access-control. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/access-control.module.ts
 *
 * Ressources DB touchées : roles, permissions, role_permissions, platform_role_assignments
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Resolve-permissionsInput): Promise<Resolve-permissionsResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { Injectable } from '@nestjs/common';

export interface ResolvePermissionsInput {
  // TODO: champs d'entrée
}

export interface ResolvePermissionsResult {
  // TODO: champs de sortie
}

/** Cas d'usage `resolve-permissions` — transaction unique, audit. */
@Injectable()
export class ResolvePermissionsUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: ResolvePermissionsInput,
  ): Promise<ResolvePermissionsResult> {
    throw new Error('Not implemented: resolve-permissions');
  }
}
