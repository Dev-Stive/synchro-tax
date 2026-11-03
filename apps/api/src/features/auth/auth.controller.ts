/**
 * Rôle : Contrôleur d'agrégation des 6 flux d'authentification
 * publiques. Expose `/v1/auth/*` et délègue à des use-cases dédiés
 * (`./use-cases/`).
 *
 * ⚠️ **Routes couvertes** (7 endpoints) :
 *   - `POST /v1/auth/login`                  → LoginUseCase (retourne 200 + cookie OU 401 mfa_required + challengeToken)
 *   - `POST /v1/auth/register`               → RegisterUseCase (201, ne pose PAS de cookie)
 *   - `POST /v1/auth/logout`                 → LogoutUseCase (session requise, 200 + clearCookie)
 *   - `POST /v1/auth/verify-contact`         → VerifyContactUseCase (@Public, active le compte)
 *   - `POST /v1/auth/password-reset/request` → PasswordResetUseCase.executeRequest (anti-énum, toujours 200)
 *   - `POST /v1/auth/password-reset/confirm` → PasswordResetUseCase.executeConfirm
 *   - `POST /v1/auth/mfa/challenge`          → MfaChallengeUseCase (challengeToken + code → cookie)
 *
 * ⚠️ **Flow MFA 2 étapes** — `login` ne valide **jamais** de code TOTP :
 *    il émet un `challengeToken` (HMAC signé, TTL 5 min) dans le 401
 *    `auth.mfa_required`. Le client appelle ensuite
 *    `POST /v1/auth/mfa/challenge` avec ce token + `totpCode` OU
 *    `recoveryCode`. **Aucune re-validation du mot de passe**.
 *
 * ⚠️ **Routes NON couvertes ici** (contrôleurs dédiés, un par domaine
 *    self-service) :
 *   - `/v1/me/mfa/factors/*`        → `mfa-factors.controller.ts`
 *   - `/v1/me/mfa/recovery-codes/*` → `mfa-recovery-codes.controller.ts`
 *   - `/v1/me/devices/*`            → `devices.controller.ts`
 *   - `/v1/me/consents/*`           → `user-consents.controller.ts`
 *   - `/v1/me/sessions/*` + `/v1/me`→ `me.controller.ts`
 *   - `/v1/ussd/webhook`            → `ussd-sessions.controller.ts` (HMAC)
 *   - `/v1/platform/users/*`        → `users.controller.ts` (PlatformRoleGuard)
 *
 * Dépend de :
 *   - `./auth.dto.ts` (7 schémas Zod + 7 classes OpenAPI + 8 classes réponse)
 *   - `./use-cases/login.use-case.ts`
 *   - `./use-cases/register.use-case.ts`
 *   - `./use-cases/logout.use-case.ts`
 *   - `./use-cases/verify-contact.use-case.ts`
 *   - `./use-cases/password-reset.use-case.ts`
 *   - `./use-cases/mfa-challenge.use-case.ts`
 *   - `../common/decorators/current-context.decorator.ts`
 *   - `../common/decorators/public.decorator.ts`
 *   - `../common/pipes/zod-validation.pipe.ts`
 *   - `../config/configuration.ts` (`session.cookieName`, `session.cookieSecure`, `session.ttlSeconds`)
 *
 * Ressources DB touchées : aucune directement — toutes déléguées aux
 * use-cases (`users`, `user_sessions`, `mfa_factors`,
 * `mfa_recovery_codes`, `verification_challenges`, `user_consents`).
 *
 * À respecter :
 *   - **`@Public()`** sur : `login`, `register`, `verify-contact`,
 *     `password-reset/request`, `password-reset/confirm`,
 *     `mfa/challenge`. Sans ce décorateur, `SessionGuard` (global)
 *     rejette en 401 avant même d'atteindre le handler.
 *   - **`logout` n'est PAS `@Public()`** — SessionGuard doit avoir posé
 *     `ctx.userId` et `ctx.sessionId` sinon 401.
 *   - **Cookie de session** : après `login` (sans MFA) / `mfa/challenge`
 *     réussi, poser `Set-Cookie: <cookieName>=<token>; HttpOnly;
 *     Secure; SameSite=Lax; Max-Age=<ttl>; Path=/`. Le `token`
 *     n'apparaît JAMAIS dans le body — un XSS ne peut pas le lire.
 *   - **`clearCookie`** après `logout` réussi (le jeton est déjà
 *     révoqué côté serveur, on nettoie côté client).
 *   - **`mfa_required`** : `login` retourne 401 avec
 *     `code: 'auth.mfa_required'`, `requiresMfa: true` ET
 *     `challengeToken`. Le client appelle `mfa/challenge`.
 *   - **Anti-énumération `password-reset/request`** : retourne TOUJOURS
 *     `{ ok: true }` (200), que le compte existe ou non.
 *   - **`register` ne pose PAS de cookie** : le compte est
 *     `pending_verification`. Le client doit `verify-contact` puis
 *     `login`.
 *   - **i18n** : les erreurs sont traduites via `ProblemDetailsFilter`
 *     (RFC 9457) avec les clés `errors.auth-*`.
 *   - **OpenAPI** : `@ApiBody({ type: XxxRequest })` et
 *     `@ApiResponse({ type: XxxResponse })` pointent vers les classes
 *     de `auth.dto.ts` — pas de schéma inline.
 *   - **Zod validation** : chaque body passe par
 *     `new ZodValidationPipe(XxxSchema)` — la source de vérité runtime
 *     reste `auth.dto.ts`.
 *
 * Migration d'origine : 0002_identity, 0019_channels_security
 */

import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  Param,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';

import {
  CurrentContext,
  type RequestContext,
} from '../../common/decorators/current-context.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { AppConfiguration } from '../../config/configuration';
import type { TenantContext } from '../../database/tenant-context';

// DTOs — Zod (runtime) + classes (OpenAPI) + types inférés (use-cases)
import {
  // Schémas Zod
  LoginSchema,
  RegisterSchema,
  VerifyContactSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmSchema,
  MfaChallengeSchema,
  LogoutSchema,
  // Classes body (OpenAPI)
  LoginRequest,
  RegisterRequest,
  VerifyContactRequest,
  PasswordResetRequest,
  PasswordResetConfirmRequest,
  MfaChallengeRequest,
  LogoutRequest,
  // Classes réponse (OpenAPI)
  LoginResponse,
  LoginWithOrganizationResponse,
  RegisterForOrgResponse,
  MfaRequiredResponse,
  RegisterResponse,
  VerifyContactResponse,
  PasswordResetRequestResponse,
  PasswordResetConfirmResponse,
  LogoutResponse,
  MfaChallengeResponse,
  RefreshSessionResponse,
  // Types inférés (signatures)
  type LoginBody,
  type RegisterBody,
  type VerifyContactBody,
  type PasswordResetRequestBody,
  type PasswordResetConfirmBody,
  type MfaChallengeBody,
  type LogoutBody,
} from './auth.dto';

import { LoginUseCase } from './use-cases/login.use-case';
import { LogoutUseCase } from './use-cases/logout.use-case';
import { LoginByOrgUseCase } from './use-cases/login-by-org.use-case';
import { RegisterForOrgUseCase } from './use-cases/register-for-org.use-case';
import { MfaChallengeUseCase } from './use-cases/mfa-challenge.use-case';
import { PasswordResetUseCase } from './use-cases/password-reset.use-case';
import { RegisterUseCase } from './use-cases/register.use-case';
import { VerifyContactUseCase } from './use-cases/verify-contact.use-case';
import { RefreshSessionUseCase } from './use-cases/refresh-session.use-case';

/**
 * Contrôleur agrégateur `/v1/auth/*`.
 *
 * Chaque endpoint HTTP délègue à un use-case dédié :
 *   - orchestration métier = use-case
 *   - HTTP (cookies, IP, User-Agent) = controller
 *   - validation = Zod via `ZodValidationPipe`
 *   - OpenAPI = classes de `auth.dto.ts`
 */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly cookieName: string;
  private readonly cookieSecure: boolean;
  private readonly sessionTtlSeconds: number;

  constructor(
    config: ConfigService<AppConfiguration, true>,
    private readonly login: LoginUseCase,
    private readonly register: RegisterUseCase,
    private readonly logout: LogoutUseCase,
    private readonly verifyContact: VerifyContactUseCase,
    private readonly passwordReset: PasswordResetUseCase,
    private readonly mfaChallenge: MfaChallengeUseCase,
    private readonly loginByOrg: LoginByOrgUseCase,
    private readonly registerForOrg: RegisterForOrgUseCase,
    private readonly refresh: RefreshSessionUseCase,
  ) {
    this.cookieName = config.get('session.cookieName', { infer: true });
    this.cookieSecure = config.get('session.cookieSecure', { infer: true });
    this.sessionTtlSeconds = config.get('session.ttlSeconds', { infer: true });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/login
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Connexion — email OU téléphone + mot de passe.
   *
   * **Succès (200)** : cookie de session posé + `{ user, session }`
   * (utilisateur sans TOTP enrôlé).
   *
   * **Cas MFA (401)** : si un TOTP est enrôlé, lève 401
   * `auth.mfa_required` avec `requiresMfa: true` **et `challengeToken`**
   * (HMAC signé, TTL 5 min). Le client doit appeler
   * `POST /v1/auth/mfa/challenge` avec ce token + code TOTP/recovery.
   * **Aucune session n'est créée à cette étape**, et le mot de passe
   * n'est PAS re-validé à l'étape 2.
   *
   * **Anti-énumération** : email inconnu et mot de passe faux renvoient
   * 401 `auth.invalid_credentials` identiques.
   *
   * **Lock-out** : 5 échecs mot de passe → 403 `auth.user_locked`
   * pendant 15 min.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Connexion',
    description:
      'Email OU téléphone + mot de passe. Si un TOTP est enrôlé, ' +
      'retourne 401 `auth.mfa_required` + `challengeToken` (le client ' +
      'appelle `POST /v1/auth/mfa/challenge`). En cas de succès, pose ' +
      'un cookie httpOnly.',
  })
  @ApiBody({ type: LoginRequest })
  @ApiResponse({
    status: 200,
    type: LoginResponse,
    description: 'Connexion réussie — cookie httpOnly posé.',
  })
  @ApiResponse({
    status: 401,
    type: MfaRequiredResponse,
    description:
      'Identifiants invalides OU second facteur requis ' +
      '(`requiresMfa: true` + `challengeToken`).',
  })
  @ApiResponse({
    status: 403,
    description:
      'Compte verrouillé (`auth.user_locked`) ou désactivé (`auth.user_disabled`).',
  })
  async loginEndpoint(
    @Body(new ZodValidationPipe(LoginSchema)) body: LoginBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    const result = await this.login.execute(ctx, {
      email: body.email,
      phoneE164: body.phoneE164,
      password: body.password,
      ipAddress: req.ip ?? null,
      userAgent: (req.headers['user-agent'] as string | undefined) ?? null,
      deviceId: null, // Phase 4 : lire `X-Device-Id` header
      ttlSeconds: this.sessionTtlSeconds,
    });

    res.cookie(this.cookieName, result.token, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      maxAge: this.sessionTtlSeconds * 1000,
      path: '/',
    });

    return {
      user: result.user,
      session: result.session,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/register
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Inscription — crée un compte `pending_verification`.
   *
   * Enregistre les consentements (2 obligatoires), envoie un code par
   * email/SMS. **Ne pose PAS de cookie** — le client doit
   * `verify-contact` puis `login`.
   */
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Inscription',
    description:
      'Crée un compte en `pending_verification`, enregistre les 2 ' +
      'consentements obligatoires et envoie un code de vérification.',
  })
  @ApiBody({ type: RegisterRequest })
  @ApiResponse({
    status: 201,
    type: RegisterResponse,
    description: 'Compte créé — code de vérification envoyé.',
  })
  @ApiResponse({
    status: 400,
    description: 'Aucun contact fourni (`auth.contact_required`).',
  })
  @ApiResponse({
    status: 409,
    description:
      'Email (`auth.email_taken`) ou téléphone (`auth.phone_taken`) déjà pris.',
  })
  @ApiResponse({
    status: 422,
    description:
      'Consentement manquant (`auth.consent_required`) ou mot de passe faible (`auth.password_weak`).',
  })
  async registerEndpoint(
    @Body(new ZodValidationPipe(RegisterSchema)) body: RegisterBody,
  ): Promise<RegisterResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    const result = await this.register.execute(ctx, {
      fullName: body.fullName,
      email: body.email,
      phoneE164: body.phoneE164,
      password: body.password,
      locale: body.locale,
      acceptedConsents: body.acceptedConsents,
    });

    // TODO(Phase 4) : envoyer `result.challenges` via NotificationService.
    // Ne JAMAIS retourner les codes dans la réponse HTTP en production.
    return {
      user: result.user,
      // challenges: result.challenges, // debug local uniquement
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/login/:slug
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Connexion contextualisée par slug d'organisation.
   *
   * Le client arrive depuis `<slug>.guc.cm/login` (sous-domaine résolu
   * par le proxy Next.js) ou `/fr/login/<slug>` (path-based). Ce
   * contrôleur appelle `LoginByOrgUseCase` qui :
   *   - résout l'org (public RLS) ;
   *   - login normal (email/téléphone + mdp) ;
   *   - **si TOTP enrôlé → 401 `auth.mfa_required` + `challengeToken`**
   *     (pas de session à cette étape) ;
   *   - sinon retourne `needsOnboarding` si ni staff ni client.
   *
   * ⚠️ **Limitation MFA + org context** — si MFA requis, la session
   *    créée par `/mfa/challenge` ne porte PAS `organizationId`
   *    actuellement (le challenge token ne le transporte pas). Fix V2
   *    recommandé.
   */
  @Public()
  @Post('login/:slug')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Connexion depuis le landing d’une organisation',
    description:
      'Équivalent de `POST /v1/auth/login`, contextualisé par le slug. ' +
      'Si TOTP enrôlé → 401 `auth.mfa_required` + `challengeToken`. ' +
      'Retourne `needsOnboarding = true` si ni staff ni client.',
  })
  @ApiParam({ name: 'slug', example: 'acme-cm' })
  @ApiBody({ type: LoginRequest })
  @ApiResponse({
    status: 200,
    type: LoginWithOrganizationResponse,
    description: 'Connexion réussie — cookie httpOnly posé avec contexte org.',
  })
  @ApiResponse({
    status: 401,
    type: MfaRequiredResponse,
    description:
      'Identifiants invalides OU second facteur requis ' +
      '(`requiresMfa: true` + `challengeToken`).',
  })
  @ApiResponse({
    status: 404,
    description: 'Slug inconnu ou organisation non publiée.',
  })
  async loginByOrgEndpoint(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(LoginSchema)) body: LoginBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginWithOrganizationResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };

    const result = await this.loginByOrg.execute(
      ctx,
      slug,
      body,
      {
        ipAddress: req.ip ?? null,
        userAgent: (req.headers['user-agent'] as string | undefined) ?? null,
      },
      this.sessionTtlSeconds,
    );

    res.cookie(this.cookieName, result.token, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      maxAge: this.sessionTtlSeconds * 1000,
      path: '/',
    });

    return result.response;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/register/:slug
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Inscription depuis le landing d'une organisation.
   *
   * Le client consent explicitement à devenir client de l'org. La
   * `business_party` est créée automatiquement. **Pas de cookie** —
   * le compte reste `pending_verification`.
   */
  @Public()
  @Post('register/:slug')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Inscription depuis le landing d’une organisation',
    description:
      'Crée un compte `pending_verification` et une `business_party` liée ' +
      'à l’organisation. Ne pose pas de cookie.',
  })
  @ApiParam({ name: 'slug', example: 'acme-cm' })
  @ApiBody({ type: RegisterRequest })
  @ApiResponse({
    status: 201,
    type: RegisterForOrgResponse,
    description:
      'Compte et business_party créés — code de vérification envoyé.',
  })
  @ApiResponse({
    status: 404,
    description: 'Slug inconnu ou organisation non publiée.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email/téléphone déjà utilisé, ou party déjà existante.',
  })
  async registerForOrgEndpoint(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(RegisterSchema)) body: RegisterBody,
  ): Promise<RegisterForOrgResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    return this.registerForOrg.execute(ctx, slug, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/logout
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Déconnexion — révoque la session courante et supprime le cookie.
   *
   * **Session requise** (pas de `@Public()`) — `SessionGuard` a déjà
   * posé `ctx.userId` et `ctx.sessionId`. **Idempotent** :
   * `revoked: false` si la session était déjà révoquée. Toujours 200.
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: 'Déconnexion',
    description:
      'Révoque la session courante et supprime le cookie. Idempotent — ' +
      'toujours 200, même si la session était déjà révoquée.',
  })
  @ApiBody({ type: LogoutRequest, required: false })
  @ApiResponse({
    status: 200,
    type: LogoutResponse,
    description: 'Session révoquée (ou déjà révoquée).',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  async logoutEndpoint(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(LogoutSchema)) body: LogoutBody,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LogoutResponse> {
    const result = await this.logout.execute(ctx, {
      sessionId: ctx.sessionId ?? '',
      reason: body.reason,
    });
    res.clearCookie(this.cookieName, { path: '/' });
    return result;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/verify-contact
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérification de contact (email OU téléphone) après inscription.
   *
   * Consomme le challenge `signup` et active le compte si
   * `pending_verification`. **Ne crée PAS de session** — le client doit
   * `login` après. **Anti-énumération** : un email/téléphone inconnu
   * renvoie la même erreur `auth.challenge_invalid` qu'un code faux.
   */
  @Public()
  @Post('verify-contact')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Vérifier un code de contact',
    description:
      'Consomme le challenge `signup` (ou `contact_change`) et active ' +
      'le compte si `pending_verification`. Ne crée pas de session.',
  })
  @ApiBody({ type: VerifyContactRequest })
  @ApiResponse({
    status: 200,
    type: VerifyContactResponse,
    description: 'Contact vérifié — compte activé si nécessaire.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Code invalide/expiré (`auth.challenge_invalid`), trop de ' +
      'tentatives (`auth.challenge_attempts_exceeded`) ou mauvais purpose ' +
      '(`auth.challenge_wrong_purpose`).',
  })
  async verifyContactEndpoint(
    @Body(new ZodValidationPipe(VerifyContactSchema)) body: VerifyContactBody,
  ): Promise<VerifyContactResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    return this.verifyContact.execute(ctx, {
      email: body.email,
      phoneE164: body.phoneE164,
      code: body.code,
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/password-reset/request
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Demande de reset — envoie un code à 6 chiffres si le compte existe.
   *
   * **Anti-énumération stricte** : retourne TOUJOURS `{ ok: true }` (200),
   * que le compte existe ou non.
   */
  @Public()
  @Post('password-reset/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Demander un reset de mot de passe',
    description:
      'Envoie un code à 6 chiffres si le compte existe. Réponse TOUJOURS ' +
      '200 (anti-énumération).',
  })
  @ApiBody({ type: PasswordResetRequest })
  @ApiResponse({
    status: 200,
    type: PasswordResetRequestResponse,
    description: 'Requête acceptée (code envoyé si compte existant).',
  })
  async passwordResetRequestEndpoint(
    @Body(new ZodValidationPipe(PasswordResetRequestSchema))
    body: PasswordResetRequestBody,
  ): Promise<PasswordResetRequestResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    await this.passwordReset.executeRequest(ctx, {
      email: body.email,
      phoneE164: body.phoneE164,
    });
    return { ok: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/password-reset/confirm
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Confirmation de reset — vérifie le code et applique le nouveau mot
   * de passe. Révoque TOUTES les sessions de l'utilisateur.
   */
  @Public()
  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Confirmer un reset de mot de passe',
    description:
      'Vérifie le code, applique la politique sur le nouveau mot de ' +
      'passe, hashe, et révoque toutes les sessions de l’utilisateur.',
  })
  @ApiBody({ type: PasswordResetConfirmRequest })
  @ApiResponse({
    status: 200,
    type: PasswordResetConfirmResponse,
    description: 'Mot de passe mis à jour, sessions révoquées.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Code invalide/expiré (`auth.challenge_invalid`) ou mot de passe ' +
      'faible (`auth.password_weak`).',
  })
  async passwordResetConfirmEndpoint(
    @Body(new ZodValidationPipe(PasswordResetConfirmSchema))
    body: PasswordResetConfirmBody,
  ): Promise<PasswordResetConfirmResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    await this.passwordReset.executeConfirm(ctx, {
      email: body.email,
      phoneE164: body.phoneE164,
      code: body.code,
      newPassword: body.newPassword,
    });
    return { ok: true };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/mfa/challenge
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Second facteur (TOTP OU recovery code) — étape 2 du flow MFA.
   *
   * Consomme le **`challengeToken`** reçu dans le 401 `auth.mfa_required`
   * (émis par `LoginUseCase`), vérifie le code TOTP/recovery, et crée la
   * session. **Aucune re-validation du mot de passe** — le challenge
   * token prouve que l'étape 1 a réussi.
   *
   * Un seul de `totpCode` / `recoveryCode` — refus 400 sinon (Zod
   * `refine`).
   */
  @Public()
  @Post('mfa/challenge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Second facteur (TOTP ou recovery code)',
    description:
      'Consomme le `challengeToken` du 401 `auth.mfa_required`, vérifie ' +
      'le code TOTP/recovery, pose le cookie de session.',
  })
  @ApiBody({ type: MfaChallengeRequest })
  @ApiResponse({
    status: 200,
    type: MfaChallengeResponse,
    description: 'Second facteur validé — cookie httpOnly posé.',
  })
  @ApiResponse({
    status: 400,
    description: 'Ni `totpCode` ni `recoveryCode` fourni.',
  })
  @ApiResponse({
    status: 401,
    description:
      'Challenge token invalide/expiré (`auth.mfa_challenge_invalid`, ' +
      '`auth.mfa_challenge_expired`) OU code MFA invalide ' +
      '(`auth.mfa_invalid`).',
  })
  async mfaChallengeEndpoint(
    @Body(new ZodValidationPipe(MfaChallengeSchema)) body: MfaChallengeBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MfaChallengeResponse> {
    const ctx: TenantContext = { userId: null, organizationIds: [] };
    const result = await this.mfaChallenge.execute(ctx, {
      challengeToken: body.challengeToken,
      totpCode: body.totpCode,
      recoveryCode: body.recoveryCode,
      ipAddress: req.ip ?? null,
      userAgent: (req.headers['user-agent'] as string | undefined) ?? null,
      deviceId: null,
      ttlSeconds: this.sessionTtlSeconds,
    });

    res.cookie(this.cookieName, result.token, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      maxAge: this.sessionTtlSeconds * 1000,
      path: '/',
    });

    return { session: result.session };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POST /v1/auth/refresh
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Rafraîchit la session courante — rotation du token + extension
   * du TTL.
   *
   * **Session requise** (pas de `@Public()`) — `SessionGuard` a déjà
   * validé le cookie et posé `ctx.userId` + `ctx.sessionId`.
   *
   * ⚠️ **Rotation du token** — l'ancien `guc_session` devient invalide.
   *    Le client DOIT utiliser le nouveau cookie (retourné dans
   *    `Set-Cookie`). Côté navigateur c'est transparent (le navigateur
   *    applique le `Set-Cookie` automatiquement).
   *
   * ⚠️ **Multi-onglets** — orchestrer côté client via
   *    `use-refresh.ts` (leader-election via `localStorage` +
   *    `BroadcastChannel`) pour éviter que plusieurs onglets tentent
   *    de refresh en parallèle (le second échouerait avec l'ancien
   *    token déjà invalidé).
   *
   * ⚠️ **Idempotence NON garantie** — 2 refresh consécutifs avec le
   *    MÊME cookie : le 2ᵉ échoue (token déjà tourné). Le client doit
   *    n'appeler `refresh` qu'UNE fois par cycle.
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({
    summary: 'Rafraîchir la session',
    description:
      'Prolonge la durée de vie de la session en ROTANT le token. ' +
      'L’ancien cookie `guc_session` devient invalide. Session ' +
      'requise — `SessionGuard` doit avoir validé le cookie.',
  })
  @ApiResponse({
    status: 200,
    type: RefreshSessionResponse,
    description: 'Session rafraîchie — nouveau cookie httpOnly posé.',
  })
  @ApiResponse({
    status: 401,
    description:
      'Session absente ou expirée (`auth.session_required`). ' +
      'Le client doit se reconnecter.',
  })
  async refreshEndpoint(
    @CurrentContext() ctx: RequestContext,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RefreshSessionResponse> {
    const result = await this.refresh.execute(ctx, {
      sessionId: ctx.sessionId ?? '',
    });

    // Rotation du cookie — même nom, nouveau token, même config.
    res.cookie(this.cookieName, result.token, {
      httpOnly: true,
      secure: this.cookieSecure,
      sameSite: 'lax',
      maxAge: this.sessionTtlSeconds * 1000,
      path: '/',
    });

    return { session: result.session };
  }
}
