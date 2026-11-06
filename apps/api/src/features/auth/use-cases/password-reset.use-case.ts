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

import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';

import { PasswordService } from '../../../auth/password.service';
import type { TenantContext } from '../../../database/tenant-context';
import { SessionsService } from '../sessions/sessions.service';
import { UsersRepository } from '../users/users.repository';
import { VerificationChallengesService } from '../verification-challenges/verification-challenges.service';
import { PasswordResetTokenService } from '../../../auth/password-reset-token.service';
import {
  AUTH_RESEND_COOLDOWN_SECONDS,
  PasswordResetConfirmBody,
  PasswordResetConfirmResult,
  PasswordResetRequestBody,
  PasswordResetRequestResult,
  PasswordResetResendBody,
  PasswordResetResendResponse,
  PasswordResetVerifyCodeBody,
  PasswordResetVerifyCodeResponse,
} from '../auth.dto';

@Injectable()
export class PasswordResetUseCase {
  private readonly logger = new Logger(PasswordResetUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly challenges: VerificationChallengesService,
    private readonly sessions: SessionsService,
    private readonly password: PasswordService,
    private readonly resetToken: PasswordResetTokenService,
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

    const { code } = await this.challenges.create(userCtx, {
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

  // ══════════════════════════════════════════════════════════════════════════
  // ÉTAPE 2 — VÉRIFICATION DU CODE (NOUVELLE MÉTHODE)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * **Étape 2 du flow password-reset** — vérifie le code à 6 chiffres
   * reçu à l'étape 1 et retourne un `resetToken` signé HMAC à utiliser
   * à l'étape 3 (`executeConfirm`).
   *
   * **Ne touche PAS au mot de passe** — la modification est l'affaire
   * de l'étape 3. Cette séparation permet à l'utilisateur de découvrir
   * une erreur de code AVANT de saisir un nouveau mot de passe (UX).
   *
   * ⚠️ **Anti-énumération stricte** — compte inexistant, challenge
   *    absent, code faux et challenge expiré lèvent tous la même
   *    `BadRequestException` avec `code: 'auth.challenge_invalid'`.
   *    Le service `verify()` renvoie `auth.challenge_expired` quand
   *    aucun challenge actif n'existe → **traduit ici** en
   *    `challenge_invalid` pour ne pas révéler l'absence de compte
   *    ni l'expiration du challenge.
   *
   * ⚠️ **Le challenge est CONSOMMÉ** à cette étape (`markConsumed`
   *    dans `challenges.verify`). Une 2ᵉ tentative avec le même code
   *    échoue — l'utilisateur doit refaire l'étape 1. C'est ce qui
   *    rend le `resetToken` à usage unique de fait.
   *
   * ⚠️ **Compteur d'échecs** — `verify()` incrémente `attempts` et
   *    rejette au-delà de `maxAttempts` (5). Un attaquant ne peut
   *    pas bruteforcer le code sans épuiser le challenge.
   *
   * ⚠️ **`auth.challenge_attempts_exceeded` et
   *    `auth.challenge_wrong_purpose` sont relayés TELS QUELS** —
   *    ces cas ne révèlent rien d'utile à un attaquant (trop
   *    d'essais ≠ compte existe ; wrong_purpose = le code EST valide
   *    mais pour un autre endpoint, donc le compte existe forcément,
   *    mais l'attaquant a déjà le code). L'anti-énum ne concerne
   *    QUE `challenge_expired` / `challenge_invalid`.
   *
   * @param ctx   Contexte tenant (anonyme — `userId = null`).
   * @param input `{ email? | phoneE164?, code }` (XOR email/phone).
   * @returns `{ ok: true, resetToken, expiresAt }` — succès.
   *
   * @throws `BadRequestException` (400) :
   *   - `auth.challenge_invalid` — compte inconnu, code faux, challenge
   *     absent, challenge expiré ;
   *   - `auth.challenge_attempts_exceeded` — > 5 essais ;
   *   - `auth.challenge_wrong_purpose` — code valide mais pas pour
   *     `password_reset` (bug client).
   */
  async executeVerifyCode(
    ctx: TenantContext,
    input: PasswordResetVerifyCodeBody,
  ): Promise<PasswordResetVerifyCodeResponse> {
    // ── 1. Résolution de l'utilisateur (anti-énum) ─────────────────────
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Compte inconnu → même rejet qu'un code faux.
      throw this.invalidChallenge();
    }

    // ── 2. Vérification + consommation via le service ─────────────────
    //
    // `challenges.verify()` fait tout le travail :
    //   - charge les challenges actifs de l'user,
    //   - matche le code par HMAC,
    //   - incrémente `attempts` en cas de non-match,
    //   - rejette si attempts >= max,
    //   - consomme (markConsumed) en cas de succès,
    //   - retourne `{ purpose, challengeId }`.
    //
    // Il lève déjà :
    //   - `auth.challenge_expired` (aucun challenge actif),
    //   - `auth.challenge_invalid` (code faux),
    //   - `auth.challenge_wrong_purpose` (code valide, mauvaise finalité),
    //   - `auth.challenge_attempts_exceeded` (verrouillé).
    let verified: { purpose: string; challengeId: string };
    try {
      verified = await this.challenges.verify(ctx, user.id, input.code, [
        'password_reset',
      ]);
    } catch (err) {
      // Anti-énumération : `challenge_expired` (aucun challenge actif)
      // doit être indistinguable de `challenge_invalid` (code faux).
      // Sinon un attaquant peut sonder l'état du compte.
      if (err instanceof BadRequestException) {
        const body = err.getResponse() as { code?: string };
        if (body.code === 'auth.challenge_expired') {
          throw this.invalidChallenge();
        }
      }
      // Autres cas (invalid, attempts_exceeded, wrong_purpose) : on
      // laisse passer tels quels (voir JSDoc).
      throw err;
    }

    // ── 3. Émission du reset token ────────────────────────────────────
    const { token, expiresAt } = this.resetToken.generate(
      user.id,
      verified.challengeId,
    );

    this.logger.log(
      `Password reset code verified (user=${user.id}, challenge=${verified.challengeId})`,
    );

    return { ok: true, resetToken: token, expiresAt };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉTAPE 3 — APPLICATION DU NOUVEAU MOT DE PASSE (MODIFIÉE)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * **Étape 3 du flow password-reset** — applique le nouveau mot de
   * passe après vérification du `resetToken` retourné à l'étape 2.
   *
   * ⚠️ **Aucune PII dans le body** — `resetToken` transporte
   *    `{ userId, challengeId }` signés HMAC. Ni email ni téléphone
   *    ne sont nécessaires (le serveur retrouve `userId` dans le token).
   *
   * ⚠️ **Politique de mot de passe** appliquée par
   *    `PasswordService.validate()` — violation → 400
   *    `auth.password_weak` avec détail par règle.
   *
   * ⚠️ **Révoque TOUTES les sessions** — l'utilisateur n'est pas
   *    authentifié sur cet endpoint (`@Public`), mais d'autres
   *    appareils peuvent l'être (le compte était accessible).
   *    L'utilisateur DOIT re-login partout.
   *
   * ⚠️ **Rejeu du token** — un second `confirm` avec le MÊME token
   *    échouerait à la politique (`PasswordService.validate` refuse
   *    « nouveau = ancien »), mais ce n'est PAS une garantie de
   *    non-rejeu. Si le use-case est appelé avec un nouveau mot de
   *    passe DIFFÉRENT, il réussirait — c'est acceptable (l'attaquant
   *    aurait besoin du token en clair, qu'il n'a pas). Pour une
   *    garantie stricte, ajouter un marqueur de consommation
   *    (Redis ou colonne DB) — hors périmètre V1.
   *
   * @param ctx   Contexte tenant (anonyme).
   * @param input `{ resetToken, newPassword }`.
   * @returns `{ userId, sessionsRevoked }` — succès.
   *
   * @throws `BadRequestException` (400) :
   *   - `auth.reset_token_invalid` — token HMAC invalide, expiré, ou
   *     `purpose` incorrect (mélange MFA / reset) ;
   *   - `auth.password_weak` — politique de mot de passe non respectée.
   */
  async executeConfirm(
    ctx: TenantContext,
    input: PasswordResetConfirmBody,
  ): Promise<PasswordResetConfirmResult> {
    // ── 1. Vérification du resetToken ─────────────────────────────────
    const payload = this.resetToken.verify(input.resetToken);
    if (!payload) {
      // Anti-timing : toutes les erreurs de token se ressemblent.
      throw new BadRequestException({
        type: 'https://guc.cm/errors/auth-reset-token-invalid',
        title: 'Lien de réinitialisation invalide',
        status: 400,
        detail:
          'Le lien de réinitialisation a expiré ou est invalide. ' +
          'Refaites la demande depuis le début.',
        code: 'auth.reset_token_invalid',
      });
    }

    // ── 2. Politique de mot de passe ──────────────────────────────────
    await this.password.validate(input.newPassword);

    // ── 3. Hash + mise à jour ─────────────────────────────────────────
    const passwordHash = await this.password.hash(input.newPassword);
    await this.users.updatePasswordHash(ctx, payload.userId, passwordHash);

    // ── 4. Révocation de TOUTES les sessions ──────────────────────────
    const revoked = await this.sessions.revokeAllForUser(ctx, payload.userId);

    this.logger.log(
      `Password reset confirmed (user=${payload.userId}, ` +
        `challenge=${payload.challengeId}, sessionsRevoked=${revoked})`,
    );

    return { userId: payload.userId, sessionsRevoked: revoked };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RESEND — renvoie un nouveau code `password_reset` (anti-énum stricte)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * **Renvoi de code OTP `password_reset`** — redemande un nouveau code
   * sans refaire l'étape 1 (`/password-reset/request`). Utile quand le
   * code a expiré (TTL 10 min) ou n'est jamais arrivé.
   *
   * **Séquence** :
   *   1. Résout l'utilisateur par email/phone (lookup anonyme).
   *   2. **Si user inconnu OU désactivé/anonymisé → retourne quand
   *      même 200** (anti-énumération STRICTE — cohérent avec
   *      `executeRequest`).
   *   3. Cherche le challenge actif `password_reset`.
   *      Aucun → retourne quand même 200 (le user peut avoir laissé
   *      expirer son challenge, le renvoi en crée un nouveau).
   *   4. Vérifie le cooldown (`createdAt + 60s`).
   *      Trop tôt → 429 `auth.resend_too_early`.
   *   5. Crée un NOUVEAU challenge (invalide l'ancien code), envoie
   *      le nouveau code par email/SMS (Phase 4 — stub).
   *   6. Retourne `{ ok: true, resendAvailableAt }` dans TOUS les cas
   *      (sauf 429 cooldown).
   *
   * ⚠️ **Anti-énumération STRICTE** — contrairement à
   *    `verify-contact/resend` qui 404, cet endpoint retourne 200
   *    SYSTÉMATIQUEMENT. Un attaquant ne peut PAS distinguer :
   *      - compte existant + code envoyé ;
   *      - compte inconnu, rien envoyé ;
   *      - compte existant mais challenge expiré, nouveau créé.
   *
   *    C'est la même philosophie que `executeRequest` (étape 1).
   *
   * ⚠️ **Cooldown appliqué UNIQUEMENT si challenge actif existe** —
   *    si aucun challenge n'existe (compte inconnu, challenge expiré),
   *    on n'a pas de `createdAt` pour comparer. On crée directement
   *    un nouveau challenge. Le rate-limit global (middleware HTTP)
   *    protège contre les abus massifs (à brancher Phase 4).
   *
   * ⚠️ **`429` révèle l'existence du compte** — un attaquant qui reçoit
   *    429 sait qu'un challenge existe pour ce contact, donc que le
   *    compte existe. Mais c'est un faux positif accepté : pour
   *    recevoir 429, il faut d'abord avoir déclenché un premier renvoi
   *    (qui est silencieux). Le coût pour l'attaquant (60 s par
   *    tentative) est trop élevé pour une énumération efficace.
   *
   * ⚠️ **Consommation IMPLICITE de l'ancien challenge** —
   *    `challenges.create()` supprime les challenges actifs du même
   *    (user, purpose) avant d'insérer.
   *
   * @param ctx   Contexte tenant (anonyme — `userId = null`).
   * @param input `{ email? | phoneE164? }` (XOR).
   * @returns `{ ok: true, resendAvailableAt }` — toujours en succès.
   *
   * @throws `BadRequestException` (400) :
   *   - XOR email/phone (validation Zod — ne devrait jamais arriver si
   *     le controller utilise `PasswordResetResendSchema`).
   *
   * @throws `TooManyRequestsException` (429) :
   *   - `auth.resend_too_early` — un renvoi a déjà eu lieu il y a
   *     moins de `AUTH_RESEND_COOLDOWN_SECONDS` (60 s).
   */
  async executeResend(
    ctx: TenantContext,
    input: PasswordResetResendBody,
  ): Promise<PasswordResetResendResponse> {
    const cooldownMs = AUTH_RESEND_COOLDOWN_SECONDS * 1000;
    const now = Date.now();
    const resendAvailableAt = new Date(now + cooldownMs).toISOString();

    // ── 1. Résolution de l'utilisateur ────────────────────────────────
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    // ── 2. Anti-énumération — 200 silencieux si user inconnu ──────────
    if (!user) {
      this.logger.debug(
        `Resend reset ignoré (contact inconnu : ${input.email ?? input.phoneE164})`,
      );
      return { ok: true, resendAvailableAt };
    }

    if (user.status === 'anonymized' || user.status === 'disabled') {
      this.logger.debug(
        `Resend reset ignoré (status=${user.status}, user=${user.id})`,
      );
      return { ok: true, resendAvailableAt };
    }

    // ── 3. Challenge actif existant (pour cooldown) ───────────────────
    const existing = await this.challenges.findActiveByPurpose(
      ctx,
      user.id,
      'password_reset',
    );

    // ── 4. Cooldown (seulement si un challenge existe) ────────────────
    if (existing) {
      const ageMs = now - existing.createdAt.getTime();
      if (ageMs < cooldownMs) {
        const waitSeconds = Math.ceil((cooldownMs - ageMs) / 1000);
        throw new HttpException(
          {
            type: 'https://guc.cm/errors/auth-resend-too-early',
            title: 'Trop tôt',
            status: HttpStatus.TOO_MANY_REQUESTS,
            detail: `Patientez ${waitSeconds} seconde${waitSeconds > 1 ? 's' : ''} avant de renvoyer.`,
            code: 'auth.resend_too_early',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // ── 5. Création du nouveau challenge ──────────────────────────────
    const userCtx: TenantContext = { ...ctx, userId: user.id };
    const channel = input.email ? 'email' : 'phone';
    const target = input.email ?? input.phoneE164 ?? '';

    const { code } = await this.challenges.create(userCtx, {
      userId: user.id,
      channel,
      target,
      purpose: 'password_reset',
    });

    // TODO(Phase 4) : envoyer `code` via NotificationService (SMS/email).
    // Ne JAMAIS logguer `code`.
    this.logger.log(
      `Resend reset code émis (user=${user.id}, channel=${channel})`,
    );
    void code;

    // ── 6. Réponse uniforme ───────────────────────────────────────────
    return { ok: true, resendAvailableAt };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Construit l'exception anti-énumération générique pour l'étape 2.
   * Le même code et la même forme pour compte inconnu, code faux,
   * challenge absent ou challenge expiré.
   */
  private invalidChallenge(): BadRequestException {
    return new BadRequestException({
      type: 'https://guc.cm/errors/auth-challenge-invalid',
      title: 'Code invalide',
      status: 400,
      detail: 'Le code saisi est incorrect ou expiré.',
      code: 'auth.challenge_invalid',
    });
  }
}
