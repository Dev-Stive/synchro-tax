/**
 * Rôle : Cas d'usage `assign-platform-role` de la feature access-control. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/access-control/access-control.module.ts
 *
 * Ressources DB touchées : roles, permissions, role_permissions, platform_role_assignments
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Assign-platform-roleInput): Promise<Assign-platform-roleResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import { Injectable } from '@nestjs/common';

export interface AssignPlatformRoleInput {
  // TODO: champs d'entrée
}

export interface AssignPlatformRoleResult {
  // TODO: champs de sortie
}

/** Cas d'usage `assign-platform-role` — transaction unique, audit. */
@Injectable()
export class AssignPlatformRoleUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: AssignPlatformRoleInput,
  ): Promise<AssignPlatformRoleResult> {
    throw new Error('Not implemented: assign-platform-role');
  }
}
