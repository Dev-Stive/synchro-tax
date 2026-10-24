/**
 * Rôle : Cas d'usage `password-reset` de la feature auth. Une transaction unique ; erreurs DB traduites ; audit de l'action. Expose execute(ctx, input) qui orchestre le dépôt + les services.
 *
 * Dépend de :
 *   - apps/api/src/features/auth/auth.module.ts
 *
 * Ressources DB touchées : users, user_consents, user_sessions, verification_challenges, devices, mfa_factors, mfa_recovery_codes, ussd_sessions
 *
 * À implémenter :
 *   - async execute(ctx: TenantContext, input: Password-resetInput): Promise<Password-resetResult
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */
import { Injectable } from '@nestjs/common';

export interface PasswordResetInput {
  // TODO: champs d'entrée
}

export interface PasswordResetResult {
  // TODO: champs de sortie
}

/** Cas d'usage `password-reset` — transaction unique, audit. */
@Injectable()
export class PasswordResetUseCase {
  /**
   * Exécute le cas d'usage.
   *
   * @param _ctx Contexte tenant
   * @param _input Données d'entrée validées
   */
  async execute(
    _ctx: unknown,
    _input: PasswordResetInput,
  ): Promise<PasswordResetResult> {
    throw new Error('Not implemented: password-reset');
  }
}
