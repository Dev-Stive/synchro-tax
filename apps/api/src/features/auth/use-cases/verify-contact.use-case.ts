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
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { UsersRepository } from '../users/users.repository';
import { VerificationChallengesService } from '../verification-challenges/verification-challenges.service';
import {
  VerifyContactBody,
  AUTH_RESEND_COOLDOWN_SECONDS,
  type VerifyContactResendBody,
  type VerifyContactResendResponse,
} from '../auth.dto';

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
    const { purpose } = await this.challenges.verify(ctx, user.id, input.code, [
      'signup',
      'contact_change',
    ]);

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

  // ══════════════════════════════════════════════════════════════════════════
  // RESEND — renvoie un nouveau code `signup` (rate-limited)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * **Renvoi de code OTP `signup`** — redemande un nouveau code sans
   * refaire l'inscription complète (`/register`). Utile quand le code
   * a expiré (TTL 10 min) ou n'est jamais arrivé (spam, gateway down).
   *
   * **Séquence** :
   *   1. Résout l'utilisateur par email/phone (lookup anonyme).
   *   2. **Si user inconnu → 404 `auth.no_active_challenge`** (anti-
   *      énum PARTIELLE — le user est déjà en train de vérifier SON
   *      contact, donc l'existence du compte est déjà connue).
   *   3. Cherche le challenge actif `signup` ou `contact_change`.
   *      Aucun → même 404 `auth.no_active_challenge`.
   *   4. Vérifie le cooldown (`createdAt + 60s`).
   *      Trop tôt → 429 `auth.resend_too_early`.
   *   5. Crée un NOUVEAU challenge (invalide l'ancien code), envoie
   *      le nouveau code par email/SMS (Phase 4 — stub).
   *   6. Retourne `{ ok: true, resendAvailableAt }` avec le nouveau
   *      cooldown (now + 60s).
   *
   * ⚠️ **Consommation IMPLICITE de l'ancien challenge** —
   *    `challenges.create()` supprime les challenges actifs du même
   *    (user, purpose) avant d'insérer le nouveau. L'ancien code
   *    envoyé par email/SMS devient INVALIDE — si l'utilisateur
   *    clique "Renvoyer" par erreur après avoir tapé le bon code,
   *    il doit utiliser le NOUVEAU code.
   *
   * ⚠️ **Notification gateway (Phase 4)** — le code en clair n'est
   *    PAS retourné au client. Il part par email/SMS via le futur
   *    `NotificationService`. En attendant, on log un marqueur côté
   *    serveur pour debug.
   *
   * @param ctx   Contexte tenant (anonyme — `userId = null`).
   * @param input `{ email? | phoneE164? }` (XOR).
   * @returns `{ ok: true, resendAvailableAt }` — succès.
   *
   * @throws `BadRequestException` (400) :
   *   - XOR email/phone (validation Zod — ne devrait jamais arriver si
   *     le controller utilise `VerifyContactResendSchema`).
   *
   * @throws `NotFoundException` (404) :
   *   - `auth.no_active_challenge` — user inconnu OU aucun challenge
   *     actif `signup`/`contact_change` pour ce contact. Le user doit
   *     refaire `/register`.
   *
   * @throws `TooManyRequestsException` (429) :
   *   - `auth.resend_too_early` — un renvoi a déjà eu lieu il y a
   *     moins de `AUTH_RESEND_COOLDOWN_SECONDS` (60 s).
   */
  async executeResend(
    ctx: TenantContext,
    input: VerifyContactResendBody,
  ): Promise<VerifyContactResendResponse> {
    const cooldownMs = AUTH_RESEND_COOLDOWN_SECONDS * 1000;
    const now = Date.now();

    // ── 1. Résolution de l'utilisateur ────────────────────────────────
    const user = input.email
      ? await this.users.findByEmail(ctx, input.email)
      : await this.users.findByPhone(ctx, input.phoneE164 ?? '');

    if (!user) {
      // Anti-énumération PARTIELLE — voir JSDoc.
      throw this.noActiveChallenge();
    }

    // ── 2. Challenge actif requis ─────────────────────────────────────
    //
    // ⚠️ **On accepte `signup` OU `contact_change`** — cohérent avec
    //    `execute()` qui autorise les deux purposes sur cet endpoint.
    //    Un utilisateur en cours de changement de contact peut aussi
    //    renvoyer son code.
    const existingSignup = await this.challenges.findActiveByPurpose(
      ctx,
      user.id,
      'signup',
    );
    const existingContactChange = await this.challenges.findActiveByPurpose(
      ctx,
      user.id,
      'contact_change',
    );
    const existing = existingSignup ?? existingContactChange;

    if (!existing) {
      throw this.noActiveChallenge();
    }

    // ── 3. Cooldown ────────────────────────────────────────────────────
    //
    // ⚠️ **`HttpException` + `HttpStatus.TOO_MANY_REQUESTS`** —
    //    NestJS n'expose PAS de `TooManyRequestsException` (429 ne
    //    fait pas partie des exceptions prêtes à l'emploi). On
    //    construit l'exception manuellement avec le status 429
    //    porté par le second argument (`HttpException` l'extrait
    //    pour positionner `res.status(429)`).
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

    // ── 4. Création du nouveau challenge ──────────────────────────────
    //
    // ⚠️ `challenges.create()` supprime l'ancien challenge du même
    //    (user, purpose) avant d'insérer. L'ancien code devient
    //    invalide — le nouveau code est le SEUL valide.
    const userCtx: TenantContext = { ...ctx, userId: user.id };
    const channel = input.email ? 'email' : 'phone';
    const target = input.email ?? input.phoneE164 ?? '';

    const { code } = await this.challenges.create(userCtx, {
      userId: user.id,
      channel,
      target,
      purpose: existing.purpose,
    });

    // TODO(Phase 4) : envoyer `code` via NotificationService (SMS/email).
    // Ne JAMAIS logguer `code`.
    this.logger.log(
      `Resend code émis (user=${user.id}, channel=${channel}, purpose=${existing.purpose})`,
    );
    void code; // évite le "unused var" tant que le gateway n'est pas branché

    // ── 5. Réponse ────────────────────────────────────────────────────
    return {
      ok: true,
      resendAvailableAt: new Date(now + cooldownMs).toISOString(),
    };
  }

  /**
   * Construit l'exception 404 `auth.no_active_challenge` (anti-énum
   * partielle pour `verify-contact/resend`).
   *
   * @internal
   */
  private noActiveChallenge(): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/auth-no-active-challenge',
      title: 'Aucun challenge actif',
      status: 404,
      detail:
        'Aucun challenge de vérification actif pour ce contact. ' +
        'Refaites l’inscription pour recevoir un nouveau code.',
      code: 'auth.no_active_challenge',
    });
  }
}
