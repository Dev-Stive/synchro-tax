/**
 * Rôle : Orchestrateur du flux de connexion (email/téléphone + mot de
 * passe → session OU challenge MFA).
 *
 * Le flow est en 2 étapes :
 *   1. `POST /v1/auth/login` (ce use-case) — vérifie le mot de passe.
 *      Si TOTP enrôlé → lève **401 `auth.mfa_required` + `challengeToken`**
 *      (HMAC signé, TTL 5 min). **Aucune session n'est créée** à cette
 *      étape ; le mot de passe n'est **pas** re-validé à l'étape 2.
 *   2. `POST /v1/auth/mfa/challenge` (`MfaChallengeUseCase`) — consomme
 *      le `challengeToken`, vérifie le code TOTP/recovery, crée la
 *      session.
 *
 *
 * ⚠️ **Anti-énumération** — email inconnu et mot de passe faux
 *    renvoient la même erreur `auth.invalid_credentials` (401), même
 *    forme, même code. Un hash argon2 factice (`DUMMY_HASH`) est
 *    vérifié sur email inconnu pour garder le temps de réponse
 *    constant (anti-timing).
 *
 * ⚠️ **Lock-out progressif** — après `MAX_FAILED_ATTEMPTS` (5) échecs
 *    **consécutifs sur le mot de passe**, le compte passe `locked`
 *    pour `LOCK_SECONDS` (900 s = 15 min). Le compteur est
 *    **réinitialisé dès que le mot de passe est correct** (avant la
 *    détection MFA) — les échecs MFA ne sont pas comptés ici (voir
 *    `MfaChallengeUseCase` pour la stratégie de rate-limiting MFA, à
 *    ajouter en V2).
 *
 * ⚠️ **Rehash silencieux** — si `password.needsRehash(hash)` est vrai,
 *    on rehashe avec les paramètres argon2 courants et on met à jour
 *    `users.password_hash` (migration transparente, zéro downtime).
 *
 * ⚠️ **`touchLastLogin` uniquement sur la branche "pas de MFA"** —
 *    ce use-case met à jour `last_login_at` **seulement** s'il crée
 *    la session (utilisateur sans TOTP). Pour les utilisateurs avec
 *    MFA, `last_login_at` est mis à jour par `MfaChallengeUseCase`
 *    après validation du code (voir ce fichier).
 *
 * ✅ **Org context préservé** — `input.organizationId` est embarqué
 *    dans le payload du challenge token (signé HMAC). La session
 *    créée par `MfaChallengeUseCase` portera le bon `organizationId`
 *    (`user_sessions.organization_id`). Aucun risque de forge côté
 *    client — le payload est couvert par la signature HMAC-SHA256
 *    (même secret que `session.secret`, domaine séparé par
 *    `purpose: 'mfa_challenge'`).
 *
 * Dépend de :
 *   - `../users/users.repository.ts` (`findByEmail`, `findByPhone`,
 *     `recordFailedLogin`, `resetFailedLogin`, `touchLastLogin`,
 *     `updatePasswordHash`)
 *   - `../sessions/sessions.service.ts` (`createForUser`)
 *   - `../mfa-factors/mfa-factors.service.ts` (`hasConfirmedTotp`)
 *   - `./mfa-challenge-token.service.ts` (`generate`)
 *   - `../../../auth/password.service.ts` (`verify`, `hash`,
 *     `needsRehash`)
 *   - `../../../database/tenant-context.ts` (`TenantContext`)
 *
 * Ressources DB touchées : `users`, `user_sessions`, `mfa_factors`
 * (via les services/repositories).
 *
 * Migration d'origine : 0002_identity, 0019_channels_security
 */

import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';

import { PasswordService } from '../../../auth/password.service';
import type { TenantContext } from '../../../database/tenant-context';
import type { LoginUseCaseInput } from '../auth.dto';
import { MfaFactorsService } from '../mfa-factors/mfa-factors.service';
import type { SessionResponseDto } from '../sessions/sessions.dto';
import { SessionsService } from '../sessions/sessions.service';
import type { UserResponse } from '../users/users.service';
import { UsersRepository, type UserRow } from '../users/users.repository';
import { MfaChallengeTokenService } from '../../../auth/mfa-challenge-token.service';

/** Nombre d'échecs avant verrouillage. */
const MAX_FAILED_ATTEMPTS = 5;

/** Durée du verrouillage automatique (secondes). */
const LOCK_SECONDS = 900;

/**
 * Résultat de `execute()` — **uniquement** le succès (session créée).
 *
 * ⚠️ Le cas MFA est signalé par une **exception** `UnauthorizedException`
 *    (401) avec `code: 'auth.mfa_required'`, `requiresMfa: true` et
 *    `challengeToken` — **pas** par un variant de `LoginResult`. Le
 *    controller n'a donc qu'à gérer la branche `session`, le MFA
 *    remonte déjà en 401 via le `ProblemDetailsFilter`.
 */
export type LoginResult = {
  kind: 'session';
  /** Jeton brut à poser dans le cookie httpOnly côté controller. */
  token: string;
  session: SessionResponseDto;
  user: UserResponse;
};

@Injectable()
export class LoginUseCase {
  private readonly logger = new Logger(LoginUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsService,
    private readonly mfa: MfaFactorsService,
    private readonly password: PasswordService,
    private readonly challengeToken: MfaChallengeTokenService,
  ) {}

  /**
   * Exécute le flux de login.
   *
   * @param ctx   Contexte tenant (anonyme : `userId = null`).
   * @param input Email/téléphone + password + métadonnées HTTP
   *              (ip, ua, deviceId, ttl, organizationId).
   * @returns `LoginResult` — session créée (utilisateur sans TOTP).
   *
   * @throws UnauthorizedException (401) :
   *   - `auth.invalid_credentials` — email/téléphone inconnu, mot de
   *     passe faux, ou compte anonymisé ;
   *   - `auth.mfa_required` — mot de passe OK + TOTP enrôlé → le
   *     client doit appeler `POST /v1/auth/mfa/challenge` avec
   *     `challengeToken` + code.
   *
   * @throws ForbiddenException (403) — compte désactivé
   *         (`auth.user_disabled`) ou verrouillé (`auth.user_locked`).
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

    // ── 4. Mot de passe OK — reset compteurs + rehash ──────────────────
    //
    // ⚠️ Reset AVANT la détection MFA : le compteur protège uniquement
    //    contre le bruteforce du mot de passe. Un utilisateur qui
    //    connaît son mot de passe mais rate son TOTP ne doit pas
    //    accumuler un lockout sur le mot de passe.
    await this.users.resetFailedLogin(ctx, user.id);

    if (this.password.needsRehash(user.passwordHash)) {
      const newHash = await this.password.hash(input.password);
      await this.users.updatePasswordHash(ctx, user.id, newHash);
      this.logger.log(`Rehash silencieux (user=${user.id})`);
    }

    // ── 5. Détection MFA — TOTP enrôlé ? ───────────────────────────────
    //
    // ⚠️ Le use-case ne valide JAMAIS de code TOTP. Il émet juste un
    //    challenge token signé (HMAC, TTL 5 min) qui transporte l'userId
    //    ET l'organizationId (si login org-scoped) au client pour
    //    l'étape 2 (`POST /v1/auth/mfa/challenge`).
    //
    // ✅ L'`organizationId` est embarqué dans le payload SIGNÉ — il ne
    //    peut pas être forgé par le client, et `MfaChallengeUseCase`
    //    l'utilisera pour créer la session avec le bon contexte.
    // ── 5. Détection MFA — TOTP enrôlé ? ───────────────────────────────
    const hasTotp = await this.mfa.hasConfirmedTotp(ctx, user.id);
    if (hasTotp) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/auth-mfa-required',
        title: 'Code MFA requis',
        status: 401,
        detail:
          'Un second facteur est requis. Utilisez `POST /v1/auth/mfa/challenge` ' +
          'avec le `challengeToken` + un code TOTP ou un code de secours.',
        code: 'auth.mfa_required',
        requiresMfa: true,
        challengeToken: this.challengeToken.generate(
          user.id,
          input.organizationId ?? null,
          input.ipAddress,
          input.userAgent,
        ),
      });
    }

    // ── 6. Création de session (utilisateur sans MFA) ──────────────────
    const sessionCtx: TenantContext = { ...ctx, userId: user.id };
    const { token, session } = await this.sessions.createForUser(sessionCtx, {
      userId: user.id,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      deviceId: input.deviceId,
      ttlSeconds: input.ttlSeconds,
      organizationId: input.organizationId ?? null,
    });

    // ── 7. Touch last_login (uniquement sur succès complet) ────────────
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
   * Le même code et la même forme pour email inconnu / mot de passe faux
   * / compte anonymisé.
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
   * `failedLoginCount`, `lockedUntil`, `identityProvider`,
   * `identitySubject`).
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
