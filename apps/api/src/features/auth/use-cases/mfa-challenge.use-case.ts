/**
 * Rôle : Orchestrateur du flux de challenge MFA (second facteur) après
 * un login réussi au premier facteur.
 *
 * ⚠️ **Flux réel** : le client re-postera `POST /v1/auth/login` avec
 * email + password + mfaCode (re-vérification du mot de passe). Ce
 * use-case expose **une alternative** : `POST /v1/auth/mfa/challenge`
 * accepte un `challengeToken` pour éviter de redemander le mot de passe.
 *
 * En Phase 3, on n'a PAS de stockage de `challengeToken` — on accepte
 * `email + password + mfaCode` en re-vérifiant le mot de passe via
 * `LoginUseCase` (le use-case `mfa-challenge` reste un wrapper léger
 * pour supporter un futur token).
 *
 * Dépend de :
 *   - `../mfa-factors/mfa-factors.service.ts` (verifyTotpForLogin,
 *     verifyRecoveryCode)
 *   - `../mfa-recovery-codes/mfa-recovery-codes.service.ts`
 *     (verifyAndConsume)
 *   - `../sessions/sessions.service.ts` (createForUser)
 *
 * Ressources DB touchées : `mfa_factors`, `mfa_recovery_codes`,
 * `user_sessions`.
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `MfaChallengeResult`
 *
 * À respecter :
 *   - **Deux modes** : `totp` (code à 6 chiffres) OU `recovery`
 *     (code `XXXXX-XXXXX`). Un seul des deux par requête.
 *   - **Recovery code usage unique** : vérifié via
 *     `MfaRecoveryCodesService.verifyAndConsume()` (atomique —
     une course produit un seul succès).
 *   - **Session créée uniquement en cas de succès**.
 *   - **`mfaCode` ne doit jamais être loggé** — on loggue
 *     `factorId` ou `codeId`, jamais le code.
 *   - **Rate-limit** : le use-case ne fait PAS de rate-limit (délégué
 *     au middleware HTTP). Un attaquant pourrait essayer 10⁶ codes
 *     TOTP sans rate-limit → à brancher via `common.module.ts`.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { MfaFactorsService } from '../mfa-factors/mfa-factors.service';
import { MfaRecoveryCodesService } from '../mfa-recovery-codes/mfa-recovery-codes.service';
import type { SessionResponseDto } from '../sessions/sessions.dto';
import { SessionsService } from '../sessions/sessions.service';
import { MfaChallengeUseCaseInput } from '../auth.dto';

/**
 * Résultat de `execute()`.
 */
export interface MfaChallengeResult {
  token: string;
  session: SessionResponseDto;
}

@Injectable()
export class MfaChallengeUseCase {
  private readonly logger = new Logger(MfaChallengeUseCase.name);

  constructor(
    private readonly mfa: MfaFactorsService,
    private readonly recovery: MfaRecoveryCodesService,
    private readonly sessions: SessionsService,
  ) {}

  /**
   * Vérifie le second facteur et crée une session.
   *
   * @throws BadRequestException (400) si ni totpCode ni recoveryCode
   * @throws UnauthorizedException (401) si code invalide
   */
  async execute(
    ctx: TenantContext,
    input: MfaChallengeUseCaseInput,
  ): Promise<MfaChallengeResult> {
    if (!input.totpCode && !input.recoveryCode) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-mfa-invalid',
        title: 'Code MFA requis',
        status: 400,
        detail: 'Fournissez `totpCode` ou `recoveryCode`.',
        code: 'auth.mfa_invalid',
      });
    }

    const userCtx: TenantContext = { ...ctx, userId: input.userId };

    // 1. Vérification du second facteur
    let verified = false;
    if (input.totpCode) {
      const result = await this.mfa.verifyTotpForLogin(
        userCtx,
        input.userId,
        input.totpCode,
      );
      verified = result.ok;
    } else if (input.recoveryCode) {
      try {
        await this.recovery.verifyAndConsume(
          userCtx,
          input.userId,
          input.recoveryCode,
        );
        verified = true;
      } catch {
        verified = false;
      }
    }

    if (!verified) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/auth-mfa-invalid',
        title: 'Code MFA invalide',
        status: 401,
        detail: 'Le code saisi est incorrect ou expiré.',
        code: 'auth.mfa_invalid',
      });
    }

    // 2. Création de session
    const { token, session } = await this.sessions.createForUser(userCtx, {
      userId: input.userId,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      deviceId: input.deviceId,
      ttlSeconds: input.ttlSeconds,
      organizationId: input.organizationId,
    });

    this.logger.log(
      `MFA challenge réussi (user=${input.userId}, mode=${input.totpCode ? 'totp' : 'recovery'})`,
    );

    return { token, session };
  }
}
