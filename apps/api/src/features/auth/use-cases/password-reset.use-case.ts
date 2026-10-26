/**
 * Rôle : Orchestrateur du flux de réinitialisation de mot de passe en
 * deux étapes (`request` puis `confirm`).
 *
 * Dépend de :
 *   - `../users/users.repository.ts` (findByEmail, findByPhone,
 *     updatePasswordHash)
 *   - `../verification-challenges/verification-challenges.service.ts`
 *     (createChallenge, verifyChallenge)
 *   - `../sessions/sessions.service.ts` (revokeAllExceptCurrent — pour
 *     invalider toutes les sessions après reset)
 *   - `../../../auth/password.service.ts` (validate, hash)
 *
 * Ressources DB touchées : `users`, `verification_challenges`,
 * `user_sessions`.
 *
 * À implémenter :
 *   - `executeRequest(ctx, input)` → `PasswordResetRequestResult`
 *   - `executeConfirm(ctx, input)` → `PasswordResetConfirmResult`
 *
 * À respecter :
 *   - **Anti-énumération** : `executeRequest` retourne **toujours** 200
 *     (même si l'email/téléphone est inconnu) — sinon un attaquant peut
 *     tester si un compte existe. Le message de succès est identique
 *     dans tous les cas.
 *   - **Canal générique** : "un code a été envoyé si le compte existe".
 *   - **Challenge purpose `password_reset`** : `executeConfirm` appelle
 *     `verifyChallenge(..., ['password_reset'])` — un code `signup` ne
 *     peut PAS être utilisé pour reset le password.
 *   - **Politique password** : `PasswordService.validate()` sur le
 *     nouveau mot de passe.
 *   - **Rehash** : `PasswordService.hash()` sur le nouveau.
 *   - **Révocation** : après reset, on révoque TOUTES les sessions de
 *     l'utilisateur (toutes les autres sessions sont compromises si le
 *     compte était accédé). Le client devra se reconnecter.
 *   - **Le code de reset n'est jamais retourné au client** — il part
 *     par email/SMS (stub Phase 4). Seul le code retourné par le service
 *     est passé au `notificationGateway.send()` (à brancher).
 *
 * Migrations d'origine : 0002_identity
 */

import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { PasswordService } from '../../../auth/password.service';
import type { TenantContext } from '../../../database/tenant-context';
import { SessionsService } from '../sessions/sessions.service';
import { UsersRepository } from '../users/users.repository';
import { VerificationChallengesService } from '../verification-challenges/verification-challenges.service';
import {
  PasswordResetConfirmBody,
  PasswordResetRequestBody,
} from '../auth.dto';

/**
 * Résultat de `executeRequest()`. Volontairement vide — la réponse HTTP
 * est la même que le compte existe ou non (anti-énumération).
 */
export interface PasswordResetRequestResult {
  /** Indicateur interne (log only) — jamais retourné au client. */
  sent: boolean;
}

/**
 * Résultat de `executeConfirm()`.
 */
export interface PasswordResetConfirmResult {
  userId: string;
  sessionsRevoked: number;
}

@Injectable()
export class PasswordResetUseCase {
  private readonly logger = new Logger(PasswordResetUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly challenges: VerificationChallengesService,
    private readonly sessions: SessionsService,
    private readonly password: PasswordService,
  ) {}

  /**
   * Étape 1 — demande de reset.
   *
   * Envoie un code à 6 chiffres par email/SMS. Retourne toujours 200
   * (même si le compte n'existe pas) pour empêcher l'énumération.
   *
   * @param ctx   Contexte tenant (anonyme)
   * @param input Email ou téléphone cible
   * @returns `{ sent }` — `false` si compte inconnu (log only, ne pas
   *          exposer au client)
   */
  async executeRequest(
    ctx: TenantContext,
    input: PasswordResetRequestBody,
  ): Promise<PasswordResetRequestResult> {
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Anti-énumération : on ne fait rien mais on ne le dit pas.
      this.logger.debug(
        `Reset request ignoré (contact inconnu : ${input.email ?? input.phoneE164})`,
      );
      return { sent: false };
    }

    if (user.status === 'anonymized' || user.status === 'disabled') {
      this.logger.debug(
        `Reset request ignoré (status=${user.status}, user=${user.id})`,
      );
      return { sent: false };
    }

    const userCtx: TenantContext = { ...ctx, userId: user.id };
    const channel = input.email ? 'email' : 'phone';
    const target = input.email ?? input.phoneE164 ?? '';

    const { code } = await this.challenges.createChallenge(userCtx, {
      userId: user.id,
      channel,
      target,
      purpose: 'password_reset',
    });

    // TODO(Phase 4) : envoyer `code` via NotificationService (SMS/email).
    // Ne JAMAIS logguer `code`.
    this.logger.log(`Reset code émis (user=${user.id}, channel=${channel})`);
    void code; // évite le "unused var" tant que le gateway n'est pas branché

    return { sent: true };
  }

  /**
   * Étape 2 — confirmation du reset.
   *
   * Vérifie le code, applique la politique sur le nouveau mot de passe,
   * hashe et révoque TOUTES les sessions existantes.
   *
   * @throws BadRequestException (400) si code invalide/expiré, ou si
   *         nouveau mot de passe trop faible
   */
  async executeConfirm(
    ctx: TenantContext,
    input: PasswordResetConfirmBody,
  ): Promise<PasswordResetConfirmResult> {
    // 1. Résolution du user
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Anti-énumération : on renvoie la même erreur qu'un code faux.
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-challenge-invalid',
        title: 'Code invalide',
        status: 400,
        detail: 'Le code saisi est incorrect ou expiré.',
        code: 'auth.challenge_invalid',
      });
    }

    // 2. Vérification du challenge (purpose = password_reset uniquement)
    await this.challenges.verifyChallenge(ctx, user.id, input.code, [
      'password_reset',
    ]);

    // 3. Politique + hash
    this.password.validate(input.newPassword);
    const hash = await this.password.hash(input.newPassword);

    // 4. Mise à jour
    const userCtx: TenantContext = { ...ctx, userId: user.id };
    await this.users.updatePasswordHash(userCtx, user.id, hash);

    // 5. Révocation de TOUTES les sessions (compromission potentielle —
    //    le compte était accessible avec l'ancien mot de passe). Aucune
    //    session n'est présumée sûre ; le client devra se reconnecter.
    const sessionsRevoked = await this.sessions.revokeAllForUser(
      userCtx,
      user.id,
      'password_reset',
    );

    this.logger.log(
      `Password reset réussi (user=${user.id}, sessionsRevoked=${sessionsRevoked})`,
    );

    return { userId: user.id, sessionsRevoked };
  }
}
