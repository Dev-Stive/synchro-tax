/**
 * Rôle : Contrôleur self-service `/v1/me` — endpoints que l'utilisateur
 * courant appelle sur son propre compte :
 *   - `GET    /v1/me`                          → profil
 *   - `PATCH  /v1/me`                          → mise à jour du profil
 *   - `PATCH  /v1/me/password`                 → changer/définir password
 *   - `GET    /v1/me/sessions`                 → liste des sessions
 *   - `DELETE /v1/me/sessions`                 → révoquer les AUTRES sessions
 *   - `DELETE /v1/me/sessions/:id`             → révoquer une session précise
 *   - `GET    /v1/me/oauth/identities`         → liste des liens OAuth
 *   - `POST   /v1/me/oauth/:provider/authorize` → génère URL authorize (link)
 *
 * ⚠️ **Toutes les routes exigent une session** — SessionGuard global
 *    (APP_GUARD) pose `ctx.userId`, `ctx.sessionId`, `ctx.user`. Aucun
 *    `@Public()` ici.
 *
 * ⚠️ **OAuth `/me/*` ici, OAuth `/auth/*` dans `OAuthController`** —
 *    séparation par préfixe : `/v1/me/oauth/*` (self-service, identités
 *    liées, authorize link) dans ce contrôleur ; `/v1/auth/oauth/*`
 *    (flow login public, link, unlink) dans `OAuthController`. Cohérence
 *    avec la logique de routage REST.
 *
 * ⚠️ **`PATCH /v1/me/password` — endpoint critique sécurité** —
 *    SET (OAuth-only) / CHANGE (password existant), révoque les AUTRES
 *    sessions. Débloque l'unlink du dernier provider OAuth
 *    (`oauth.last_auth_method`).
 *
 * Dépend de :
 *   - `./sessions.service.ts`, `./sessions.dto.ts`
 *   - `../users/users.service.ts`, `../users/users.dto.ts`
 *   - `../use-cases/change-password.use-case.ts`
 *   - `../oauth/oauth.service.ts` (listIdentities)
 *   - `../oauth/use-cases/oauth-authorize.use-case.ts`
 *     (`OAuthAuthorizeUseCase` — flow link popup)
 *   - `../oauth/oauth.dto.ts` (`OAuthProvider`, `OAuthProviderParamSchema`,
 *     `OAuthProviderParam`, `ListOAuthIdentitiesQuery`,
 *     `ListOAuthIdentitiesQuerySchema`, `ListOAuthIdentitiesResponseDto`,
 *     `OAuthAuthorizationResponse`)
 *   - `../auth.dto.ts` (`ChangePasswordRequest`, `ChangePasswordResponse`,
 *     `ChangePasswordSchema`, `ChangePasswordBody`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *   - `../../../common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `users`, `user_sessions`,
 *   `user_identity_providers` (via les services et use-cases).
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  InternalServerErrorException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  ChangePasswordRequest,
  ChangePasswordResponse,
  ChangePasswordSchema,
  type ChangePasswordBody,
} from '../auth.dto';
import {
  ListOAuthIdentitiesQueryDto,
  ListOAuthIdentitiesQuerySchema,
  ListOAuthIdentitiesResponseDto,
  OAuthAuthorizationResponse,
  OAuthProviderParamSchema,
  type ListOAuthIdentitiesQuery,
  type OAuthProviderParam,
} from '../oauth/oauth.dto';
import { OAuthAuthorizeUseCase } from '../use-cases/oauth-authorize.use-case';
import { ChangePasswordUseCase } from '../use-cases/change-password.use-case';
import { OAuthListIdentitiesUseCase } from '../use-cases/oauth-list-identities.use-case';
import {
  UpdateUserRequest,
  UpdateUserSchema,
  UserResponse,
  type UpdateUserDto,
} from '../users/users.dto';
import { UsersService } from '../users/users.service';
import {
  ListSessionsQueryDto,
  ListSessionsQuerySchema,
  RevokeSessionRequest,
  RevokeSessionSchema,
  SessionResponseDto,
  type ListSessionsQuery,
  type RevokeSessionDto,
} from './sessions.dto';
import { SessionsService } from './sessions.service';
import { ResolvePermissionsUseCase } from '../../access-control/use-cases/resolve-permissions.use-case';
import {
  type MyPermissionsQuery,
  MyPermissionsQueryDto,
  MyPermissionsQuerySchema,
  MyPermissionsResponseDto,
} from '../../access-control/permissions/permissions.dto';

@ApiTags('me')
@ApiCookieAuth('sessionCookie')
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly changePassword: ChangePasswordUseCase,
    private readonly oauthListIdentities: OAuthListIdentitiesUseCase,
    private readonly oauthAuthorize: OAuthAuthorizeUseCase,
    private readonly resolvePermissions: ResolvePermissionsUseCase,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // PROFIL
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne le profil de l'utilisateur authentifié.
   *
   * ⚠️ Aucun champ sensible (`passwordHash`, `failedLoginCount`,
   *    `lockedUntil`, `identityProvider`, `identitySubject`).
   */
  @Get()
  @ApiOperation({
    summary: "Profil de l'utilisateur courant",
    description:
      'Retourne la fiche complète (sans champ sensible) de ' +
      "l'utilisateur authentifié.",
  })
  @ApiResponse({ status: 200, type: UserResponse })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async profile(@CurrentContext() ctx: RequestContext): Promise<UserResponse> {
    return this.users.findById(ctx, ctx.userId!);
  }

  /**
   * Met à jour le profil de l'utilisateur authentifié.
   *
   * ⚠️ Modifier `email` ou `phoneE164` efface la vérification associée
   *    — l'utilisateur devra revalider via `verify-contact`.
   */
  @Patch()
  @ApiOperation({
    summary: 'Mise à jour du profil',
    description:
      'Met à jour `fullName`, `email`, `phoneE164` ou `locale`. ' +
      'Modifier l’email ou le téléphone efface leur vérification.',
  })
  @ApiBody({ type: UpdateUserRequest })
  @ApiResponse({ status: 200, type: UserResponse })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({ status: 409, description: 'Email ou téléphone déjà utilisé' })
  async updateProfile(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(UpdateUserSchema)) body: UpdateUserDto,
  ): Promise<UserResponse> {
    return this.users.update(ctx, ctx.userId!, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PASSWORD
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Change (ou définit) le mot de passe de l'utilisateur courant.
   *
   * 2 modes automatiques (SET / CHANGE) — voir `ChangePasswordUseCase`.
   * Révoque les AUTRES sessions (garde la courante).
   */
  @Patch('password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Changer ou définir son mot de passe',
    description:
      'Change (ou définit) le mot de passe de l’utilisateur courant. ' +
      'Révoque toutes les AUTRES sessions actives. Utilisé notamment ' +
      'pour débloquer l’unlink du dernier provider OAuth ' +
      '(`oauth.last_auth_method`).',
  })
  @ApiBody({ type: ChangePasswordRequest })
  @ApiResponse({
    status: 200,
    type: ChangePasswordResponse,
    description: 'Mot de passe changé (ou défini), autres sessions révoquées.',
  })
  @ApiResponse({ status: 400, description: 'Politique ou currentPassword KO' })
  @ApiResponse({ status: 401, description: 'Mot de passe actuel incorrect' })
  async changePasswordEndpoint(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(ChangePasswordSchema)) body: ChangePasswordBody,
  ): Promise<ChangePasswordResponse> {
    const result = await this.changePassword.execute(
      ctx,
      { currentPassword: body.currentPassword, newPassword: body.newPassword },
      ctx.sessionId,
    );
    return {
      ok: true,
      wasFirstPassword: result.wasFirstPassword,
      sessionsRevoked: result.sessionsRevoked,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Permissions
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne les permissions effectives de l'utilisateur authentifié
   * dans l'organisation ciblée.
   *
   * Le endpoint agrège :
   *   - les permissions **org-scoped** (via `access_grants` actifs,
   *     filtrées par la vue `v_user_effective_permissions`) ;
   *   - en **fallback** les permissions **plateforme** (`platform.*`)
   *     si le set org est vide — voir JSDoc de
   *     `ResolvePermissionsUseCase` pour la justification.
   *
   * ⚠️ **Un utilisateur peut avoir 0 permission** dans l'org ciblée
   *    (membre `suspended`, `revoked`, ou jamais eu de grant). Le
   *    résultat `{ permissions: [] }` est **valide** — pas 404.
   *
   * ⚠️ **`periodFrom` / `periodTo` optionnels** — permettent de
   *    filtrer les permissions à une période de données (utile pour
   *    les comptables avec un grant restreint).
   *
   * @param ctx   Contexte tenant — `userId` posé par `SessionGuard`
   * @param query Query validé (`organizationId` requis)
   * @returns `{ permissions: string[] }` (triés alphabétiquement)
   *
   * @throws InternalServerErrorException (500) si `ctx.userId` absent
   *         (SessionGuard manquant — bug de câblage)
   * @throws BadRequestException (400) si `organizationId` absent ou
   *         invalide (validation Zod)
   */
  @Get('permissions')
  @ApiOperation({
    summary: 'Mes permissions effectives',
    description:
      'Retourne les codes de permission effectifs de l’utilisateur ' +
      'authentifié dans l’organisation ciblée (filtre par période ' +
      'optionnel). Source de vérité : vue `v_user_effective_permissions`. ' +
      'Renvoie `{ permissions: [] }` si aucune permission (membre ' +
      'suspendu, org inconnue, etc.) — fail-closed, pas de 404.',
  })
  @ApiQuery({ type: MyPermissionsQueryDto })
  @ApiResponse({
    status: 200,
    type: MyPermissionsResponseDto,
    description: 'Codes de permission effectifs (triés alphabétiquement)',
  })
  @ApiResponse({
    status: 400,
    description: 'Query invalide (`organizationId` requis, UUID attendu)',
  })
  @ApiResponse({
    status: 401,
    description: 'Session absente ou expirée',
  })
  async myPermissions(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(MyPermissionsQuerySchema))
    query: MyPermissionsQuery,
  ): Promise<MyPermissionsResponseDto> {
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'MePermissionsController : userId manquant (SessionGuard ?)',
      );
    }

    const set = await this.resolvePermissions.execute(ctx, {
      userId: ctx.userId,
      organizationId: query.organizationId,
      periodFrom: query.periodFrom,
      periodTo: query.periodTo,
    });

    return { permissions: [...set].sort() };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SESSIONS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste les sessions de l'utilisateur courant.
   *
   * Chaque session marquée `isCurrent=true` si c'est la session
   * courante. `includeRevoked=false` par défaut.
   */
  @Get('sessions')
  @ApiOperation({
    summary: "Liste des sessions de l'utilisateur",
    description:
      'Retourne les sessions actives (ou toutes avec ' +
      '`includeRevoked=true`). La session courante porte ' +
      '`isCurrent=true`.',
  })
  @ApiQuery({ type: ListSessionsQueryDto })
  @ApiResponse({
    status: 200,
    type: SessionResponseDto,
    isArray: true,
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async listSessions(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListSessionsQuerySchema))
    query: ListSessionsQuery,
  ): Promise<SessionResponseDto[]> {
    return this.sessions.listForUser(ctx, ctx.userId!, query, ctx.sessionId);
  }

  /**
   * Révoque toutes les sessions sauf la courante.
   *
   * ⚠️ Idempotent — `{ revoked: 0 }` si aucune autre session.
   */
  @Delete('sessions')
  @ApiOperation({
    summary: 'Déconnecter tous les autres appareils',
    description:
      "Révoque toutes les sessions actives de l'utilisateur sauf la " +
      'session courante. Utile après détection d’une compromission.',
  })
  @ApiBody({ type: RevokeSessionRequest, required: false })
  @ApiResponse({
    status: 200,
    description: 'Nombre de sessions révoquées',
    schema: {
      type: 'object',
      properties: { revoked: { type: 'number', example: 3 } },
    },
  })
  @ApiResponse({ status: 400, description: 'Session courante manquante' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async revokeAllOtherSessions(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(RevokeSessionSchema)) body: RevokeSessionDto,
  ): Promise<{ revoked: number }> {
    return this.sessions.revokeAllExceptCurrent(
      ctx,
      ctx.userId!,
      ctx.sessionId,
      body,
    );
  }

  /**
   * Révoque une session précise.
   *
   * ⚠️ Révoquer sa session courante → invalidée au prochain appel
   *    (logout). 404 si la session n'appartient pas à l'utilisateur.
   */
  @Delete('sessions/:id')
  @ApiOperation({
    summary: 'Révoquer une session',
    description:
      'Révoque la session identifiée par `id`. Retourne 404 si la ' +
      "session n'existe pas ou n'appartient pas à l'utilisateur.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: RevokeSessionRequest, required: false })
  @ApiResponse({ status: 200, type: SessionResponseDto })
  @ApiResponse({ status: 404, description: 'Session introuvable' })
  async revokeSession(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(RevokeSessionSchema)) body: RevokeSessionDto,
  ): Promise<SessionResponseDto> {
    return this.sessions.revokeSession(
      ctx,
      ctx.userId!,
      id,
      body,
      ctx.sessionId,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // OAUTH — IDENTITÉS LIÉES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste les liens OAuth actifs de l'utilisateur courant.
   *
   * ⚠️ `subject` jamais exposé (anti-fingerprinting cross-service).
   * ⚠️ `includeRevoked` — placeholder V2, accepté mais ignoré en V1.
   */
  @Get('oauth/identities')
  @ApiOperation({
    summary: 'Lister les liens OAuth de l’utilisateur',
    description:
      'Retourne les liens OAuth actifs de l’utilisateur (3 max — un ' +
      'par provider whitelisté). Le champ `subject` n’est jamais ' +
      'exposé (anti-fingerprinting).',
  })
  @ApiQuery({ type: ListOAuthIdentitiesQueryDto })
  @ApiResponse({
    status: 200,
    type: ListOAuthIdentitiesResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async listOAuthIdentities(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOAuthIdentitiesQuerySchema))
    _query: ListOAuthIdentitiesQuery,
  ): Promise<ListOAuthIdentitiesResponseDto> {
    return this.oauthListIdentities.execute(ctx);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // OAUTH — AUTHORIZE JSON (flow link popup)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Génère l'URL d'autorisation OAuth + state pour le flow **link**.
   *
   * ⚠️ **POST, pas GET** — la génération de state crée un nonce Redis
   *    (side effect), donc non-idempotent.
   *
   * ⚠️ **Différent de `GET /v1/auth/oauth/:provider`** — ce dernier
   *    (login) est `@Public()` et redirige ou retourne JSON pour le
   *    **login**. Ici on est session-required et on retourne du JSON
   *    pour le **link** (state `flow: 'link'` + `userId`).
   */
  @Post('oauth/:provider/authorize')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Obtenir l’URL d’autorisation OAuth (link popup)',
    description:
      'Génère `{ authorizationUrl, state }` pour lier un provider OAuth ' +
      'à un compte existant (flow popup). Consomme un nonce Redis ; ' +
      'state à renvoyer au `POST /v1/auth/oauth/:provider/link`.',
  })
  @ApiParam({
    name: 'provider',
    enum: ['google', 'facebook', 'apple'],
    example: 'google',
  })
  @ApiResponse({
    status: 200,
    type: OAuthAuthorizationResponse,
    description: 'URL d’autorisation + state générés',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 404,
    description: 'Provider inconnu ou désactivé',
  })
  async oauthAuthorizeJson(
    @CurrentContext() ctx: RequestContext,
    @Param(new ZodValidationPipe(OAuthProviderParamSchema))
    params: OAuthProviderParam,
  ): Promise<OAuthAuthorizationResponse> {
    return this.oauthAuthorize.execute(ctx, params.provider);
  }
}
