/**
 * Rôle : Orchestrateur du flux d'enrôlement TOTP.
 *
 * ⚠️ Ce use-case est **appelé par `mfa-factors.controller.ts`** (self-service
 * `/v1/me/mfa/factors`) — pas par `auth.controller.ts`. On le place ici
 * pour la cohérence de l'arborescence mais son controller est déjà câblé.
 *
 * Dépend de :
 *   - `../mfa-factors/mfa-factors.service.ts` (enrollTotp)
 *   - `../users/users.repository.ts` (findById — pour l'email dans
 *     l'URI otpauth)
 *
 * Ressources DB touchées : `mfa_factors`, `mfa_recovery_codes`.
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `MfaEnrollResult`
 *
 * À respecter :
 *   - **Session requise** : `ctx.userId` non-null (garanti par
 *     SessionGuard).
 *   - **Email dans l'URI otpauth** : pour que l'app d'authentification
 *     affiche « GUC:amina@example.cm » au lieu d'un UUID brut, on
 *     utilise l'email réel de l'utilisateur.
 *   - **Un seul TOTP actif** : refus 409 si un TOTP confirmé existe
 *     (géré par `MfaFactorsService.enrollTotp`).
 *   - **Codes de secours en clair dans la réponse** — le client doit
 *     les afficher ET les télécharger. Aucun endpoint ne les re-expose.
 *   - **NON branché sur le flux de login** : l'enrôlement est une
 *     action self-service. Après `confirmTotp`, le prochain login
 *     exigera le TOTP.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { MfaFactorsService } from '../mfa-factors/mfa-factors.service';
import { UsersRepository } from '../users/users.repository';

/**
 * Entrée de `execute()`. Validée par `EnrollTotpSchema` (Zod).
 */
export interface MfaEnrollInput {
  /** Libellé affiché dans l'app d'authentification (ex. « iPhone perso »). */
  label?: string;
}

/**
 * Résultat de `execute()`.
 *
 * ⚠️ `secret` et `recoveryCodes` sont retournés en clair, **une seule
 * fois**. Le client doit les afficher immédiatement et ne jamais les
 * re-demander.
 */
export interface MfaEnrollResult {
  factorId: string;
  otpauthUri: string;
  secret: string;
  recoveryCodes: string[];
}

@Injectable()
export class MfaEnrollUseCase {
  private readonly logger = new Logger(MfaEnrollUseCase.name);

  constructor(
    private readonly mfa: MfaFactorsService,
    private readonly users: UsersRepository,
  ) {}

  /**
   * Enrôle un facteur TOTP pour l'utilisateur courant.
   *
   * @param ctx   Contexte tenant (requiert `ctx.userId`)
   * @param input Label optionnel
   * @throws NotFoundException (404) si `ctx.userId` est null (défense
   *         en profondeur — SessionGuard aurait dû rejeter)
   */
  async execute(
    ctx: TenantContext,
    input: MfaEnrollInput,
  ): Promise<MfaEnrollResult> {
    if (!ctx.userId) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        code: 'users.not_found',
      });
    }

    // On récupère l'email pour l'URI otpauth (accountName lisible).
    // Sans cet email, l'utilisateur verrait `GUC:<uuid>` dans son app
    // d'authentification (Google Authenticator, Authy, 1Password…).
    const user = await this.users.findById(ctx, ctx.userId);
    const accountName = user?.email ?? ctx.userId;

    // Le service gère : refus si TOTP confirmé existant, révocation des
    // orphelins, génération secret, hash, INSERT, codes de secours.
    const result = await this.mfa.enrollTotp(
      ctx,
      ctx.userId,
      { label: input.label },
      { accountName },
    );

    this.logger.log(
      `Enrôlement TOTP initié (user=${ctx.userId}, factor=${result.factorId})`,
    );

    return {
      factorId: result.factorId,
      otpauthUri: result.otpauthUri,
      secret: result.secret,
      recoveryCodes: result.recoveryCodes,
    };
  }
}
