/**
 * Rôle : Orchestrateur du flux de connexion (email/téléphone + mot de
 * passe → session ou challenge MFA).
 *
 * Dépend de :
 *   - `../users/users.repository.ts` (findByEmail, findByPhone,
 *     recordFailedLogin, resetFailedLogin, touchLastLogin,
 *     updatePasswordHash)
 *   - `../sessions/sessions.service.ts` (createForUser)
 *   - `../mfa-factors/mfa-factors.service.ts` (findConfirmedTotpForUser,
 *     verifyTotpForLogin)
 *   - `../../../auth/password.service.ts` (verify, hash, needsRehash)
 *   - `../../../database/tenant-context.ts`
 *
 * Ressources DB touchées : `users`, `user_sessions`, `mfa_factors` (via
 * les services/repositories).
 *
 * À implémenter :
 *   - `execute(ctx, input)` → `LoginResult` (union discriminée)
 *
 * À respecter :
 *   - **Anti-énumération** : email inconnu et mot de passe faux doivent
 *     renvoyer la même erreur `auth.invalid_credentials` (401) — un
 *     attaquant ne doit pas pouvoir distinguer les deux cas.
 *   - **Lock-out progressif** : après `MAX_FAILED_ATTEMPTS` (5) échecs
 *     consécutifs, le compte passe `locked` pour `LOCK_SECONDS` (900 s
 *     = 15 min). Le compteur est réinitialisé au premier succès.
 *   - **MFA obligatoire** : si l'utilisateur a un TOTP confirmé et
 *     qu'aucun `mfaCode` n'est fourni, on lève 401 avec
 *     `code: 'auth.mfa_required'` et `requiresMfa: true`. Le client
 *     re-postera avec `email`, `password` ET `mfaCode` (re-vérification
 *     du mot de passe — pas de "challenge token" opaque à stocker).
 *   - **Rehash silencieux** : si `password.needsRehash(hash)` est vrai,
 *     on rehashe avec les paramètres argon2 courants et on met à jour
 *     `users.password_hash` (migration transparente).
 *   - **`touch_last_login`** après création de session (throttlé à
 *     5 min côté repo).
 *   - Ne jamais retourner `passwordHash`, `failedLoginCount`,
 *     `lockedUntil` — uniquement le `UserResponse` filtré.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

import { PasswordService } from '../../../auth/password.service';
import type { TenantContext } from '../../../database/tenant-context';
import { MfaFactorsService } from '../mfa-factors/mfa-factors.service';
import type { SessionResponseDto } from '../sessions/sessions.dto';
import { SessionsService } from '../sessions/sessions.service';
import type { UserResponse } from '../users/users.service';
import { UsersRepository, type UserRow } from '../users/users.repository';
import { LoginUseCaseInput } from '../auth.dto';

/** Nombre d'échecs avant verrouillage. */
const MAX_FAILED_ATTEMPTS = 5;

/** Durée du verrouillage automatique (secondes). */
const LOCK_SECONDS = 900;

/**
 * Résultat de `execute()`.
 *
 * - `kind: 'session'` → login réussi, cookie à poser côté controller.
 * - `kind: 'mfa_required'` → mot de passe OK mais TOTP manquant ; le
 *   client doit re-poster avec `mfaCode`.
 */
export type LoginResult =
  | {
      kind: 'session';
      /** Jeton brut à poser dans le cookie httpOnly côté controller. */
      token: string;
      session: SessionResponseDto;
      user: UserResponse;
    }
  | {
      kind: 'mfa_required';
      /** UUID de l'utilisateur qui a passé le 1er facteur. */
      userId: string;
    };

@Injectable()
export class LoginUseCase {
  private readonly logger = new Logger(LoginUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsService,
    private readonly mfa: MfaFactorsService,
    private readonly password: PasswordService,
  ) {}

  /**
   * Exécute le flux de login.
   *
   * @param ctx   Contexte tenant (anonyme au premier tour : `userId = null`)
   * @param input Email/téléphone + password + (mfaCode?)
   * @returns `LoginResult` — session ou challenge MFA
   * @throws UnauthorizedException (401) sur credentials invalides ou MFA
   *         invalide — message générique anti-énumération
   * @throws ForbiddenException (403) si le compte est verrouillé ou désactivé
   */
  async execute(
    ctx: TenantContext,
    input: LoginUseCaseInput,
  ): Promise<LoginResult> {
    // ── 1. Résolution de l'utilisateur ──────────────────────────────────
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Anti-énumération : on simule un hash pour ne pas révéler l'absence
      // de compte via un timing plus rapide.
      await this.password.verify(input.password, DUMMY_HASH);
      throw this.invalidCredentials();
    }

    // ── 2. Contrôle du statut du compte ────────────────────────────────
    if (user.status === 'disabled') {
      throw new ForbiddenException({
        type: 'https://guc.cm/errors/auth-user-disabled',
        title: 'Compte désactivé',
        status: 403,
        detail: 'Ce compte a été désactivé. Contactez le support.',
        code: 'auth.user_disabled',
      });
    }
    if (
      user.status === 'locked' &&
      user.lockedUntil &&
      user.lockedUntil > new Date()
    ) {
      throw new ForbiddenException({
        type: 'https://guc.cm/errors/auth-user-locked',
        title: 'Compte verrouillé',
        status: 403,
        detail: `Trop de tentatives. Réessayez après ${user.lockedUntil.toISOString()}.`,
        code: 'auth.user_locked',
      });
    }
    if (user.status === 'anonymized') {
      // Un compte anonymisé est indistinguable d'un compte inexistant.
      throw this.invalidCredentials();
    }

    // ── 3. Vérification du mot de passe ────────────────────────────────
    if (!user.passwordHash) {
      // Compte OAuth-only (identity_provider non null) → pas de login
      // par mot de passe. On simule un échec pour ne pas révéler.
      await this.password.verify(input.password, DUMMY_HASH);
      throw this.invalidCredentials();
    }

    const passwordOk = await this.password.verify(
      input.password,
      user.passwordHash,
    );

    if (!passwordOk) {
      const failed = await this.users.recordFailedLogin(
        ctx,
        user.id,
        MAX_FAILED_ATTEMPTS,
        LOCK_SECONDS,
      );
      if (failed?.status === 'locked') {
        throw new ForbiddenException({
          type: 'https://guc.cm/errors/auth-user-locked',
          title: 'Compte verrouillé',
          status: 403,
          detail: `Trop de tentatives. Réessayez dans ${LOCK_SECONDS / 60} minutes.`,
          code: 'auth.user_locked',
        });
      }
      throw this.invalidCredentials();
    }

    // ── 4. MFA (si TOTP confirmé) ──────────────────────────────────────
    // hasConfirmedTotp() distingue "pas de TOTP" de "code faux" — ce que
    // verifyTotpForLogin() ne fait pas (retourne { ok: false } dans les
    // deux cas). On vérifie donc d'abord l'existence.
    const hasTotp = await this.mfa.hasConfirmedTotp(ctx, user.id);
    if (hasTotp) {
      if (!input.mfaCode) {
        // Mot de passe OK mais second facteur manquant — le client doit
        // re-poster avec mfaCode.
        throw new UnauthorizedException({
          type: 'https://guc.cm/errors/auth-mfa-required',
          title: 'Code MFA requis',
          status: 401,
          detail: 'Un second facteur est requis. Re-postez avec `mfaCode`.',
          code: 'auth.mfa_required',
          requiresMfa: true,
        } as Record<string, unknown>);
      }
      const mfaCheck = await this.mfa.verifyTotpForLogin(
        ctx,
        user.id,
        input.mfaCode,
      );
      if (!mfaCheck.ok) {
        throw new UnauthorizedException({
          type: 'https://guc.cm/errors/auth-mfa-invalid',
          title: 'Code MFA invalide',
          status: 401,
          detail: 'Le code saisi est incorrect ou expiré.',
          code: 'auth.mfa_invalid',
        });
      }
    }

    // ── 5. Succès : reset compteurs + rehash silencieux ────────────────
    await this.users.resetFailedLogin(ctx, user.id);

    if (this.password.needsRehash(user.passwordHash)) {
      const newHash = await this.password.hash(input.password);
      await this.users.updatePasswordHash(ctx, user.id, newHash);
      this.logger.log(`Rehash silencieux (user=${user.id})`);
    }

    // ── 6. Création de session (RLS exige ctx.userId = target) ─────────
    const sessionCtx: TenantContext = { ...ctx, userId: user.id };
    const { token, session } = await this.sessions.createForUser(sessionCtx, {
      userId: user.id,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      deviceId: input.deviceId,
      ttlSeconds: input.ttlSeconds,
      organizationId: input.organizationId ?? null,
    });

    await this.users.touchLastLogin(ctx, user.id);

    this.logger.log(`Login réussi (user=${user.id}, session=${session.id})`);

    return {
      kind: 'session',
      token,
      session,
      user: this.toUserResponse(user),
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Construit l'exception générique anti-énumération.
   * Le même code et la même forme pour email inconnu / mdp faux.
   */
  private invalidCredentials(): UnauthorizedException {
    return new UnauthorizedException({
      type: 'https://guc.cm/errors/auth-invalid-credentials',
      title: 'Identifiants invalides',
      status: 401,
      detail: 'Email/téléphone ou mot de passe incorrect.',
      code: 'auth.invalid_credentials',
    });
  }

  /**
   * Mappe `UserRow` → `UserResponse` (retire `passwordHash`,
   * `failedLoginCount`, `lockedUntil`, `identityProvider`, `identitySubject`).
   */
  private toUserResponse(row: UserRow): UserResponse {
    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      emailVerifiedAt: row.emailVerifiedAt?.toISOString() ?? null,
      phoneE164: row.phoneE164,
      phoneVerifiedAt: row.phoneVerifiedAt?.toISOString() ?? null,
      status: row.status,
      locale: row.locale,
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      anonymizedAt: row.anonymizedAt?.toISOString() ?? null,
    };
  }
}

/**
 * Hash argon2id factice pour timing-safe anti-énumération.
 *
 * Généré une fois avec les paramètres OWASP 2023
 * (`m=19456,t=2,p=1`). `argon2.verify()` sur ce hash échoue toujours
 * mais prend le même temps qu'un vrai hash — un attaquant ne peut pas
 * distinguer « email inconnu » de « mot de passe faux » par le timing.
 */
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHRzb21lc2FsdA$' +
  'wJ8+8K9YhTT6gKK0W3nMjJHvWL4gT5U8IyJ6vXBsY1E';
