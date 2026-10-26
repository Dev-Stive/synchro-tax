/**
 * Rôle : Orchestrateur du flux de vérification de contact (email ou
 * téléphone) après une inscription.
 *
 * Dépend de :
 *   - `../users/users.repository.ts` (findByEmail, findByPhone, update)
 *   - `../verification-challenges/verification-challenges.service.ts`
 *     (verifyChallenge)
 *
 * Ressources DB touchées : `users`, `verification_challenges`.
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `VerifyContactResult`
 *
 * À respecter :
 *   - **Résolution de l'utilisateur** : le client ne connaît pas son
 *     `userId` (il n'a pas de session). On le retrouve par email ou
 *     téléphone (lookup anonyme — policy RLS à vérifier).
 *   - **PURPOSE `signup` uniquement** : cet endpoint sert à finaliser
 *     l'inscription. `password_reset` et `sensitive_action` ont leurs
 *     propres endpoints.
 *   - **Transition `pending_verification` → `active`** : si l'utilisateur
 *     était `pending_verification` et que la vérification réussit, on
 *     passe son statut à `active` et on pose `email_verified_at` ou
 *     `phone_verified_at`.
 *   - **NE PAS créer de session** : le client doit appeler `POST
 *     /v1/auth/login` après. L'auto-login est un anti-pattern pour un
 *     endpoint public (contourne le MFA si enrôlé).
 *   - **Rate-limit** : dépend du rate-limit global du `POST /v1/auth/*`
 *     (à brancher en Phase 4 via `common.module.ts`).
 *   - **Idempotence** : si l'utilisateur est déjà `active` et que la
 *     vérification réussit, on retourne `{ verified: true, alreadyActive: true }`
 *     sans réécrire les timestamps.
 *
 * Migrations d'origine : 0002_identity
 */

import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { UsersRepository } from '../users/users.repository';
import { VerificationChallengesService } from '../verification-challenges/verification-challenges.service';
import { VerifyContactBody } from '../auth.dto';

/**
 * Résultat de `execute()`.
 */
export interface VerifyContactResult {
  verified: true;
  userId: string;
  /** Vrai si l'utilisateur était déjà `active` (re-vérification). */
  alreadyActive: boolean;
  /** Canal effectivement vérifié. */
  channel: 'email' | 'phone';
}

@Injectable()
export class VerifyContactUseCase {
  private readonly logger = new Logger(VerifyContactUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly challenges: VerificationChallengesService,
  ) {}

  /**
   * Exécute la vérification de contact.
   *
   * @param ctx   Contexte tenant (anonyme : `userId = null`)
   * @param input Email/téléphone + code
   * @throws BadRequestException (400) si code invalide/expiré
   * @throws NotFoundException (404) si l'utilisateur n'existe pas — on
   *         peut aussi renvoyer 400 générique pour ne pas révéler
   *         l'existence de comptes (à trancher côté produit)
   */
  async execute(
    ctx: TenantContext,
    input: VerifyContactBody,
  ): Promise<VerifyContactResult> {
    // 1. Résolution de l'utilisateur
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Anti-énumération : on renvoie 400 comme un code invalide plutôt
      // que 404 — un attaquant ne peut pas distinguer "compte absent"
      // de "code faux".
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-challenge-invalid',
        title: 'Code invalide',
        status: 400,
        detail: 'Le code saisi est incorrect ou expiré.',
        code: 'auth.challenge_invalid',
      });
    }

    // 2. Vérification du challenge (consomme en cas de succès)
    //    allowedPurposes = ['signup', 'contact_change'] — voir service
    const { purpose } = await this.challenges.verifyChallenge(
      ctx,
      user.id,
      input.code,
      ['signup', 'contact_change'],
    );

    // 3. Détermine le canal vérifié
    const channel: 'email' | 'phone' = input.email ? 'email' : 'phone';

    // 4. Transition de statut si signup initial
    const alreadyActive = user.status === 'active';
    if (!alreadyActive && user.status === 'pending_verification') {
      // RLS : ctx.userId doit être l'utilisateur cible pour l'UPDATE
      const userCtx: TenantContext = { ...ctx, userId: user.id };

      await this.users.markContactVerified(userCtx, user.id, channel);
      await this.users.changeStatus(userCtx, user.id, 'active');

      this.logger.log(
        `Utilisateur activé (user=${user.id}, channel=${channel}, purpose=${purpose})`,
      );
    }

    return {
      verified: true,
      userId: user.id,
      alreadyActive,
      channel,
    };
  }
}
