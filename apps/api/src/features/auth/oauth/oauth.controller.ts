/**
 * Rôle : Contrôleur HTTP de la **façade OAuth 2.0** — expose **5
 * endpoints** répartis sur 2 préfixes fonctionnels :
 *
 *    | Verbe  | Route                                            | Auth          | Description |
 *    |---|---|---|---|
 *    | `GET`    | `/v1/auth/oauth/:provider`                       | `@Public()`   | Initie le flow — `302` vers le provider OU `200` JSON selon `Accept` |
 *    | `GET`    | `/v1/auth/oauth/:provider/callback`              | `@Public()`   | Callback provider — pose cookie + `302` OU redirige vers login |
 *    | `POST`   | `/v1/auth/oauth/:provider/link`                  | SessionGuard  | Lie un provider à un compte existant — `200` JSON |
 *    | `DELETE` | `/v1/auth/oauth/:provider/unlink`                | SessionGuard  | Délie un provider — `200` JSON |
 *    | `GET`    | `/v1/me/oauth/identities`                        | SessionGuard  | Liste les liens actifs — `200` JSON |
 *
 * ⚠️ **2 endpoints `@Public()`** — `authorize` et `callback` sont
 *    accessibles SANS session. Justification :
 *      - `authorize` — initie le flow, l'utilisateur n'est pas encore
 *        authentifié (il va consentir chez le provider).
 *      - `callback` — retour du provider, la session est créée DANS le
 *        callback (cookie posé par le controller via `Set-Cookie`).
 *
 *    ⚠️ Les 3 autres (`link`, `unlink`, `listIdentities`) exigent
 *       `SessionGuard` — pas de `@Public()`. Le guard global
 *       (`APP_GUARD`) rejette 401 `auth.session_required` si absent.
 *
 * ⚠️ **Aucun `@RequirePermission`** — les endpoints OAuth sont
 *    self-service (l'utilisateur gère SES propres liens). Aucune
 *    permission org-scoped ou plateforme n'est requise.
 *
 *    ⚠️ **Pas de `OrganizationGuard`** — les routes ne sont pas
 *       org-scoped (pas de `:organizationId` dans le path).
 *
 * ⚠️ **Content negotiation sur `authorize`** — `@Public()` +
 *    `@Res()` raw :
 *      - `Accept: application/json` → `200` avec
 *        `OAuthAuthorizationResponse` (SPA popup flow).
 *      - Sinon (browser direct) → `302` vers `authorizationUrl`.
 *
 *    ⚠️ `Cache-Control: no-store` posé sur les 2 réponses.
 *
 * ⚠️ **Callback — 3 branches `switch`** (`@Res()` raw) :
 *      - `kind: 'session'` → `Set-Cookie` + `302` vers
 *        `oauth.successRedirectUri`.
 *      - `kind: 'link_required'` → `302` vers
 *        `<web.publicUrl>/login?oauth_link=<provider>&email=<masked>`.
 *      - `kind: 'cancelled'` → `302` vers
 *        `<web.publicUrl>/login?oauth_cancelled=<errorCode>`.
 *
 *    ⚠️ Aucune réponse JSON — le callback est toujours un redirect
 *       navigateur. Le `token` de session transite via `Set-Cookie`
 *       httpOnly (jamais dans une URL).
 *
 * ⚠️ **Cookie de session** — `guc_session` (config `session.cookieName`) :
 *      - `httpOnly: true` — anti-XSS.
 *      - `secure: <session.cookieSecure>` — `true` en prod.
 *      - `sameSite: 'lax'` — compatible avec le redirect top-level
 *        du callback.
 *      - `maxAge: <session.ttlSeconds> * 1000` — aligné avec le TTL.
 *      - `path: '/'` — dispo sur tous les endpoints.
 *
 * ⚠️ **Ordre des routes — critique pour NestJS** :
 *    - `:provider/callback` (2 segments) — AVANT `:provider` (1
 *      segment) ? NON — segments distincts, pas de collision.
 *    - `:provider/link` / `:provider/unlink` — idem, distincts.
 *    - Pas de `:provider` nu sur POST/DELETE — seule `GET :provider`
 *      existe (authorize), pas de collision avec les sous-routes
 *      POST/DELETE.
 *
 * ⚠️ **Pas de `listProviders`** — l'endpoint `GET /v1/auth/oauth/providers`
 *    (documenté dans `OAuthProviderConfigResponse`) n'est PAS implémenté
 *    dans ce controller. Implémentation future V2 si nécessaire.
 *
 * ⚠️ **Pas d'endpoint `/refresh`** — les tokens OAuth du provider ne
 *    sont PAS utilisés au-delà de la session GUC. Notre session
 *    `guc_session` a son propre cycle de vie (`session.ttlSeconds`)
 *    indépendant du provider.
 *
 * Dépend de :
 *   - `./oauth.service.ts` (`authorize`, `callback`, `link`,
 *     `unlink`, `listIdentities`)
 *   - `./oauth.dto.ts` (schémas Zod, classes OpenAPI, types inférés,
 *     `OAUTH_PROVIDERS`, `OAuthProvider`, `OAuthCallbackResult`)
 *   - `../../../common/decorators/public.decorator.ts` (`Public`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *     (`CurrentContext`, `RequestContext`)
 *   - `../../../common/pipes/zod-validation.pipe.ts` (`ZodValidationPipe`)
 *   - `../../../config/configuration.ts` (`AppConfiguration`)
 *   - `@nestjs/common` (`Body`, `Controller`, `Delete`, `Get`,
 *     `HttpCode`, `HttpStatus`, `Logger`, `Param`, `ParseEnumPipe`,
 *     `Post`, `Query`, `Req`, `Res`)
 *   - `@nestjs/swagger` (`ApiBody`, `ApiCookieAuth`, `ApiOperation`,
 *     `ApiParam`, `ApiQuery`, `ApiResponse`, `ApiTags`)
 *   - `@nestjs/config` (`ConfigService`)
 *   - `express` (`Request`, `Response`)
 *
 * Ressources DB touchées : `user_identity_providers`, `users`,
 *   `user_sessions`, `user_consents`, `organizations` (via le service
 *   → use-cases).
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, sessions, user_identity_providers)
 *   - `0011_row_level_security` (RLS user-scoped)
 *   - `0024_organization_marketplace` (organizations public read)
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseEnumPipe,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { AppConfiguration } from '../../../config/configuration';
import {
  ListOAuthIdentitiesQueryDto,
  ListOAuthIdentitiesQuerySchema,
  ListOAuthIdentitiesResponseDto,
  OAuthAuthorizationQueryDto,
  OAuthAuthorizationQuerySchema,
  OAuthAuthorizationResponse,
  OAuthCallbackQueryDto,
  OAuthCallbackQuerySchema,
  OAuthErrorResponse,
  OAuthLinkRequest,
  OAuthLinkBodySchema,
  OAuthLinkResponse,
  OAUTH_PROVIDERS,
  OAuthUnlinkRequest,
  OAuthUnlinkBodySchema,
  OAuthUnlinkResponse,
  type ListOAuthIdentitiesQuery,
  type OAuthAuthorizationQuery,
  type OAuthCallbackQuery,
  type OAuthLinkBody,
  type OAuthUnlinkBody,
  type OAuthProvider,
} from './oauth.dto';
import { OAuthService } from './oauth.service';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Objet enum pour `ParseEnumPipe` — `{ google: 'google', facebook:
 * 'facebook', apple: 'apple' }`. Nécessaire car `ParseEnumPipe` attend
 * un objet, pas un array (contrairement à `z.enum(array)`).
 *
 * ⚠️ **Sync avec `OAUTH_PROVIDERS`** — si un provider est ajouté au
 *    DTO, il DOIT être ajouté ici aussi. Un provider dans
 *    `OAUTH_PROVIDERS` mais absent de `OAuthProviderEnum` serait rejeté
 *    400 par `ParseEnumPipe` AVANT le handler.
 */
const OAuthProviderEnum: Record<OAuthProvider, OAuthProvider> = {
  google: 'google',
  facebook: 'facebook',
  apple: 'apple',
};

// ══════════════════════════════════════════════════════════════════════════════
// CONTROLLER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contrôleur HTTP de la façade OAuth 2.0.
 *
 * ⚠️ **Routes réparties sur 2 préfixes** — `auth/oauth/*` (4 endpoints)
 *    et `me/oauth/identities` (1 endpoint). `@Controller()` sans
 *    préfixe, chaque méthode déclare son chemin complet.
 */
@ApiTags('auth/oauth')
@ApiCookieAuth('sessionCookie')
@Controller()
export class OAuthController {
  private readonly logger = new Logger(OAuthController.name);

  /**
   * Paramètres de cookie de session — lus une fois au boot depuis
   * `AppConfiguration.session.*`.
   *
   * ⚠️ **Caching au constructeur** — évite un `config.get()` par
   *    requête (ces valeurs sont immutables au runtime).
   */
  private readonly cookieName: string;
  private readonly cookieSecure: boolean;
  private readonly cookieMaxAgeMs: number;
  private readonly successRedirectUri: string;
  private readonly webPublicUrl: string;

  constructor(
    private readonly svc: OAuthService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.cookieName = config.get('session.cookieName', { infer: true });
    this.cookieSecure = config.get('session.cookieSecure', { infer: true });
    this.cookieMaxAgeMs =
      config.get('session.ttlSeconds', { infer: true }) * 1000;
    this.successRedirectUri = config.get('oauth.successRedirectUri', {
      infer: true,
    });
    this.webPublicUrl = config.get('web.publicUrl', { infer: true });
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // ENDPOINT 1 — GET /v1/auth/oauth/:provider (authorize)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Initie un flow OAuth — redirige vers le provider OU retourne l'URL
   * d'autorisation en JSON (selon `Accept`).
   *
   * ⚠️ **`@Public()` — aucune session requise**.
   *
   * ⚠️ **Content negotiation** :
   *    - `Accept: application/json` → `200` JSON (SPA popup).
   *    - Sinon → `302` vers `authorizationUrl` (browser direct).
   *
   *    ⚠️ **Pourquoi `@Res()` raw** — les 2 branches (302/200 JSON)
   *       ne peuvent pas cohabiter avec le retour standard NestJS.
   *
   * ⚠️ **`?org=<slug>` optionnel** — login org-scoped. Le slug est
   *    embarqué dans le state (HMAC-signé) et résolu au callback.
   *
   * ⚠️ **Codes d'erreur** — propagés du service :
   *    - `503 oauth.disabled`.
   *    - `404 oauth.provider_unknown` / `oauth.provider_disabled`.
   *
   * @param ctx      Contexte tenant `@Public()`.
   * @param provider Nom canonique du provider (validé par
   *                 `ParseEnumPipe` — 400 si invalide).
   * @param query    Query validée par `ZodValidationPipe` — `{ org?: string }`.
   * @param req      Requête Express (content negotiation).
   * @param res      Réponse Express (manipulée directement).
   * @returns        `void` — réponse posée manuellement.
   */
  @Get('auth/oauth/:provider')
  @Public()
  @ApiOperation({
    summary: 'Initie un flow OAuth (redirection provider)',
    description:
      'Redirige l’utilisateur vers le provider OAuth (Google, Facebook, ' +
      'Apple) avec un state CSRF signé HMAC + nonce Redis. Si le client ' +
      'envoie `Accept: application/json`, retourne `200` avec l’URL ' +
      'd’autorisation (SPA popup). Sinon, `302` vers le provider (flow ' +
      'browser direct). Query optionnelle `?org=<slug>` pour un login ' +
      'org-scoped.',
  })
  @ApiParam({
    name: 'provider',
    description: 'Nom canonique du provider OAuth',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  @ApiQuery({ type: OAuthAuthorizationQueryDto })
  @ApiResponse({
    status: 302,
    description: 'Redirection vers le provider (Location header)',
  })
  @ApiResponse({
    status: 200,
    type: OAuthAuthorizationResponse,
    description: 'URL d’autorisation + state (mode JSON — SPA)',
  })
  @ApiResponse({
    status: 404,
    type: OAuthErrorResponse,
    description:
      'Provider inconnu ou désactivé (`oauth.provider_unknown` / ' +
      '`oauth.provider_disabled`)',
  })
  @ApiResponse({
    status: 503,
    type: OAuthErrorResponse,
    description: 'OAuth globalement désactivé (`oauth.disabled`)',
  })
  async authorize(
    @CurrentContext() ctx: RequestContext,
    @Param('provider', new ParseEnumPipe(OAuthProviderEnum))
    provider: OAuthProvider,
    @Query(new ZodValidationPipe(OAuthAuthorizationQuerySchema))
    query: OAuthAuthorizationQuery,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.svc.authorize(ctx, provider, query);

    // Anti-cache : le state est one-shot.
    res.setHeader('Cache-Control', 'no-store');

    const accept = req.headers.accept ?? '';
    if (accept.includes('application/json')) {
      res.status(HttpStatus.OK).json(result);
      return;
    }

    res.redirect(HttpStatus.FOUND, result.authorizationUrl);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ENDPOINT 2 — GET /v1/auth/oauth/:provider/callback
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Callback OAuth 2.0 — reçoit le retour du provider après consentement.
   *
   * ⚠️ **`@Public()` — aucune session préalable** — la session est
   *    créée DANS ce handler (cookie posé).
   *
   * ⚠️ **3 branches `switch (result.kind)`** :
   *    - `'session'` → `Set-Cookie` + `302` vers `successRedirectUri`.
   *    - `'link_required'` → `302` vers `/login?oauth_link=...`.
   *    - `'cancelled'` → `302` vers `/login?oauth_cancelled=...`.
   *
   *    ⚠️ **`token` JAMAIS dans l'URL** — uniquement dans le
   *    `Set-Cookie` (header httpOnly).
   *
   * ⚠️ **`Cache-Control: no-store` sur les 3 branches**.
   *
   * @param ctx      Contexte tenant `@Public()`.
   * @param provider Nom canonique du provider.
   * @param query    Query validée — XOR `{ code, state }` OU `{ error, ... }`.
   * @param req      Requête Express (`req.ip`, `req.headers['user-agent']`).
   * @param res      Réponse Express (posée manuellement).
   * @returns        `void`.
   */
  @Get('auth/oauth/:provider/callback')
  @Public()
  @ApiOperation({
    summary: 'Callback OAuth (retour provider)',
    description:
      'Reçoit le code d’autorisation (ou une erreur `access_denied`) du ' +
      'provider. Pose le cookie `guc_session` et redirige vers ' +
      '`oauth.successRedirectUri` si succès. Sinon redirige vers ' +
      '`/login?oauth_link=...` (compte existant, anti-takeover) ou ' +
      '`/login?oauth_cancelled=...` (utilisateur a refusé).',
  })
  @ApiParam({
    name: 'provider',
    description: 'Nom canonique du provider OAuth',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  @ApiQuery({ type: OAuthCallbackQueryDto })
  @ApiResponse({
    status: 302,
    description:
      'Redirection finale : successRedirectUri (session) / login ' +
      '(link_required) / login (cancelled)',
  })
  @ApiResponse({
    status: 400,
    type: OAuthErrorResponse,
    description:
      'State invalide/expiré/déjà consommé (`oauth.state_*`) ou flow ' +
      'incohérent',
  })
  @ApiResponse({
    status: 403,
    type: OAuthErrorResponse,
    description: 'Compte désactivé (`auth.user_disabled`)',
  })
  @ApiResponse({
    status: 404,
    type: OAuthErrorResponse,
    description: 'Provider inconnu/désactivé',
  })
  @ApiResponse({
    status: 422,
    type: OAuthErrorResponse,
    description:
      'Email manquant (`oauth.email_missing`) ou non vérifié ' +
      '(`oauth.email_unverified`)',
  })
  @ApiResponse({
    status: 502,
    type: OAuthErrorResponse,
    description:
      'Échec échange token ou fetch userinfo chez le provider ' +
      '(`oauth.exchange_failed` / `oauth.userinfo_failed`)',
  })
  @ApiResponse({
    status: 503,
    type: OAuthErrorResponse,
    description: 'OAuth globalement désactivé (`oauth.disabled`)',
  })
  async callback(
    @CurrentContext() ctx: RequestContext,
    @Param('provider', new ParseEnumPipe(OAuthProviderEnum))
    provider: OAuthProvider,
    @Query(new ZodValidationPipe(OAuthCallbackQuerySchema))
    query: OAuthCallbackQuery,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.svc.callback(ctx, provider, query, {
      ipAddress: req.ip ?? null,
      userAgent: req.headers['user-agent'] ?? null,
    });

    res.setHeader('Cache-Control', 'no-store');

    switch (result.kind) {
      case 'session': {
        res.cookie(this.cookieName, result.token, {
          httpOnly: true,
          secure: this.cookieSecure,
          sameSite: 'lax',
          maxAge: this.cookieMaxAgeMs,
          path: '/',
        });
        this.logger.log(
          `OAuth callback — session (provider=${provider}, ` +
            `user=${result.response.user.id})`,
        );
        res.redirect(HttpStatus.FOUND, this.successRedirectUri);
        return;
      }

      case 'link_required': {
        const target =
          `${this.webPublicUrl}/login` +
          `?oauth_link=${encodeURIComponent(provider)}` +
          `&email=${encodeURIComponent(result.maskedEmail)}`;
        this.logger.log(
          `OAuth callback — link_required (provider=${provider})`,
        );
        res.redirect(HttpStatus.FOUND, target);
        return;
      }

      case 'cancelled': {
        const target =
          `${this.webPublicUrl}/login` +
          `?oauth_cancelled=${encodeURIComponent(result.errorCode)}`;
        this.logger.log(
          `OAuth callback — cancelled (provider=${provider}, ` +
            `error=${result.errorCode})`,
        );
        res.redirect(HttpStatus.FOUND, target);
        return;
      }

      default: {
        const _exhaustive: never = result;
        throw new Error(
          `OAuth callback — branche non gérée : ${JSON.stringify(_exhaustive)}`,
        );
      }
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ENDPOINT 3 — POST /v1/auth/oauth/:provider/link
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Lie un provider OAuth à un compte existant (utilisateur authentifié
   * courant).
   *
   * ⚠️ **Session requise** — `SessionGuard` global.
   *
   * ⚠️ **Flow SPA popup** — le frontend a fait sa propre OAuth dance
   *    (popup), obtenu `code` + `state` dans l'URL de callback, et
   *    POSTe ce body pour finaliser.
   *
   * ⚠️ **Anti-CSRF strict** — `state.userId` doit matcher `ctx.userId`
   *    (vérifié dans `OAuthLinkUseCase`). Refus 403
   *    `oauth.state_user_mismatch` sinon.
   *
   * ⚠️ **Réponse `200 OK`** (pas 201) — action idempotente qui retourne
   *    l'état final, pas de création de ressource.
   *
   * @param ctx      Contexte tenant (`userId` requis).
   * @param provider Nom canonique du provider.
   * @param body     Body validé par `OAuthLinkBodySchema` — `{ code, state }`.
   * @returns        `OAuthLinkResponse` — `{ linked: true, identity }`.
   */
  @Post('auth/oauth/:provider/link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lie un provider OAuth à un compte existant',
    description:
      'Finalise une liaison OAuth depuis les paramètres. Le frontend a ' +
      'fait sa propre OAuth dance (popup), POST `{ code, state }` pour ' +
      'rattacher le provider au compte authentifié. Anti-CSRF : ' +
      '`state.userId` doit matcher `ctx.userId`. 409 si le provider est ' +
      'déjà lié OU si l’identité appartient à un autre compte.',
  })
  @ApiParam({
    name: 'provider',
    description: 'Nom canonique du provider OAuth',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  @ApiBody({ type: OAuthLinkRequest })
  @ApiResponse({
    status: 200,
    type: OAuthLinkResponse,
    description: 'Provider lié au compte',
  })
  @ApiResponse({
    status: 400,
    type: OAuthErrorResponse,
    description: 'Body invalide ou state KO (`oauth.state_*`)',
  })
  @ApiResponse({
    status: 401,
    type: OAuthErrorResponse,
    description: 'Session absente (`auth.session_required`)',
  })
  @ApiResponse({
    status: 403,
    type: OAuthErrorResponse,
    description: 'Anti-CSRF (`oauth.state_user_mismatch`)',
  })
  @ApiResponse({
    status: 409,
    type: OAuthErrorResponse,
    description:
      'Provider déjà lié (`oauth.already_linked`) OU identité liée ' +
      'ailleurs (`oauth.identity_linked_elsewhere`)',
  })
  @ApiResponse({
    status: 502,
    type: OAuthErrorResponse,
    description: 'Échec exchange/fetch côté provider',
  })
  @ApiResponse({
    status: 503,
    type: OAuthErrorResponse,
    description: 'OAuth désactivé',
  })
  async link(
    @CurrentContext() ctx: RequestContext,
    @Param('provider', new ParseEnumPipe(OAuthProviderEnum))
    provider: OAuthProvider,
    @Body(new ZodValidationPipe(OAuthLinkBodySchema))
    body: OAuthLinkBody,
  ): Promise<OAuthLinkResponse> {
    return this.svc.link(ctx, provider, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ENDPOINT 4 — DELETE /v1/auth/oauth/:provider/unlink
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Délie un provider OAuth du compte authentifié courant.
   *
   * ⚠️ **Session requise** — `SessionGuard` global.
   *
   * ⚠️ **Garde-fou `last_auth_method`** — le use-case refuse 422 si
   *    c'est le dernier moyen d'authentification (OAuth-only + 1 lien).
   *
   * ⚠️ **Idempotence NON garantie** — un second unlink → 404
   *    `oauth.not_linked`.
   *
   * @param ctx      Contexte tenant (`userId` requis).
   * @param provider Nom canonique du provider.
   * @param body     Body validé par `OAuthUnlinkBodySchema` — `{ reason? }`.
   * @returns        `OAuthUnlinkResponse` — `{ unlinked: true, provider }`.
   */
  @Delete('auth/oauth/:provider/unlink')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Délie un provider OAuth du compte',
    description:
      'Retire le lien OAuth du provider pour l’utilisateur courant. ' +
      'Refuse 422 si c’est le dernier moyen d’authentification d’un ' +
      'compte sans password (protection anti-lockout). Retourne 404 si ' +
      'le lien n’existe pas (idempotence stricte — pas de no-op 200).',
  })
  @ApiParam({
    name: 'provider',
    description: 'Nom canonique du provider OAuth',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  @ApiBody({ type: OAuthUnlinkRequest, required: false })
  @ApiResponse({
    status: 200,
    type: OAuthUnlinkResponse,
    description: 'Provider délié',
  })
  @ApiResponse({
    status: 400,
    type: OAuthErrorResponse,
    description: 'Body invalide (motif trop court/long)',
  })
  @ApiResponse({
    status: 401,
    type: OAuthErrorResponse,
    description: 'Session absente (`auth.session_required`)',
  })
  @ApiResponse({
    status: 404,
    type: OAuthErrorResponse,
    description:
      'Provider non lié (`oauth.not_linked`) ou inconnu ' +
      '(`oauth.provider_unknown`)',
  })
  @ApiResponse({
    status: 422,
    type: OAuthErrorResponse,
    description: 'Dernier moyen d’authentification (`oauth.last_auth_method`)',
  })
  @ApiResponse({
    status: 503,
    type: OAuthErrorResponse,
    description: 'OAuth désactivé',
  })
  async unlink(
    @CurrentContext() ctx: RequestContext,
    @Param('provider', new ParseEnumPipe(OAuthProviderEnum))
    provider: OAuthProvider,
    @Body(new ZodValidationPipe(OAuthUnlinkBodySchema))
    body: OAuthUnlinkBody,
  ): Promise<OAuthUnlinkResponse> {
    return this.svc.unlink(ctx, provider, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ENDPOINT 5 — GET /v1/me/oauth/identities
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste les liens OAuth actifs de l'utilisateur courant.
   *
   * ⚠️ **Session requise** — `SessionGuard` global.
   *
   * ⚠️ **Pas de pagination** — 3 liens max (un par provider whitelisté).
   *
   * ⚠️ **`subject` JAMAIS exposé** — anti-fingerprinting cross-service.
   *
   * ⚠️ **`includeRevoked` — placeholder V2** — accepté mais ignoré en V1.
   *
   * @param ctx    Contexte tenant (`userId` requis).
   * @param _query Query validée par `ZodValidationPipe` (rejette
   *               `includeRevoked=maybe` → 400). Non utilisée en V1.
   * @returns      `ListOAuthIdentitiesResponseDto` — `{ items }`.
   */
  @Get('me/oauth/identities')
  @ApiOperation({
    summary: 'Liste les liens OAuth de l’utilisateur',
    description:
      'Retourne les liens OAuth actifs de l’utilisateur (3 max — un par ' +
      'provider whitelisté). Le champ `subject` n’est jamais exposé ' +
      '(anti-fingerprinting). `includeRevoked` accepté mais ignoré en ' +
      'V1 (placeholder V2).',
  })
  @ApiQuery({ type: ListOAuthIdentitiesQueryDto })
  @ApiResponse({
    status: 200,
    type: ListOAuthIdentitiesResponseDto,
    description: 'Liens OAuth actifs (ordre canonique)',
  })
  @ApiResponse({
    status: 400,
    type: OAuthErrorResponse,
    description: 'Query invalide (`includeRevoked` non booléen)',
  })
  @ApiResponse({
    status: 401,
    type: OAuthErrorResponse,
    description: 'Session absente (`auth.session_required`)',
  })
  async listIdentities(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOAuthIdentitiesQuerySchema))
    _query: ListOAuthIdentitiesQuery,
  ): Promise<ListOAuthIdentitiesResponseDto> {
    return this.svc.listIdentities(ctx);
  }
}
