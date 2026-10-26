/**
 * Rôle : Contrôleur self-service `/v1/me` — regroupe les endpoints que
 * l'utilisateur courant appelle sur son propre compte :
 *   - `GET    /v1/me`              → profil (délégué à `UsersService`)
 *   - `PATCH  /v1/me`              → mise à jour du profil
 *   - `GET    /v1/me/sessions`     → liste des sessions
 *   - `DELETE /v1/me/sessions`     → révoquer toutes les AUTRES sessions
 *   - `DELETE /v1/me/sessions/:id` → révoquer une session précise
 *
 * Le contrôleur est placé dans `features/auth/sessions/` parce
 * qu'il est majoritairement dédié à la gestion des sessions ; il importe
 * `UsersService` pour les deux endpoints profil.
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/sessions/sessions.service.ts`
 *   - `apps/api/src/features/auth/sessions/sessions.dto.ts`
 *   - `apps/api/src/features/auth/users/users.service.ts`
 *   - `apps/api/src/features/auth/users/users.dto.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *   - `apps/api/src/common/guards/session.guard.ts` (global, via APP_GUARD)
 *
 * Ressources DB touchées : `users`, `user_sessions` (via les services).
 *
 * À respecter :
 *   - **Aucun `@Public()`** — toutes les routes exigent une session.
 *   - `SessionGuard` (global) s'exécute en premier et pose `ctx.userId`,
 *     `ctx.sessionId`, `ctx.user`.
 *   - Pas de `PlatformRoleGuard` — un utilisateur gère ses propres
 *     sessions, pas besoin de rôle plateforme.
 *   - `ctx.userId` est TOUJOURS non-null ici (garanti par SessionGuard).
 *   - OpenAPI : `@ApiCookieAuth('sessionCookie')`, `@ApiOperation`,
 *     `@ApiResponse`, `@ApiParam`, `@ApiBody`, `@ApiQuery`.
 *   - Les erreurs remontent au `ProblemDetailsFilter` global →
 *     problem+json traduit via `I18nService`.
 *
 * Migration d'origine : 0002_identity
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
  UpdateUserRequest,
  UpdateUserSchema,
  UserResponse as UserResponseClass,
  type UpdateUserDto,
} from '../users/users.dto';
import { UsersService } from '../users/users.service';
import {
  ListSessionsQuerySchema,
  RevokeSessionRequest,
  RevokeSessionSchema,
  SessionResponseDto,
  type ListSessionsQuery,
  type RevokeSessionDto,
} from './sessions.dto';
import { SessionsService } from './sessions.service';

@ApiTags('me')
@ApiCookieAuth('sessionCookie')
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // PROFIL
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne le profil de l'utilisateur authentifié.
   */
  @Get()
  @ApiOperation({
    summary: "Profil de l'utilisateur courant",
    description:
      "Retourne la fiche complète (sans champ sensible) de l'utilisateur authentifié.",
  })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  async profile(
    @CurrentContext() ctx: RequestContext,
  ): Promise<UserResponseClass> {
    return this.users.findById(ctx, ctx.userId!);
  }

  /**
   * Met à jour le profil de l'utilisateur authentifié.
   *
   * Champs modifiables : `fullName`, `email`, `phoneE164`, `locale`.
   * Le `status` n'est **pas** modifiable en self-service.
   *
   * ⚠️ Modifier `email` ou `phoneE164` **efface** la vérification
   * associée — l'utilisateur devra revalider via `verify-contact`.
   */
  @Patch()
  @ApiOperation({
    summary: 'Mise à jour du profil',
    description:
      'Met à jour `fullName`, `email`, `phoneE164` ou `locale`. ' +
      'Modifier l’email ou le téléphone efface leur vérification.',
  })
  @ApiBody({ type: UpdateUserRequest })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({ status: 409, description: 'Email ou téléphone déjà utilisé' })
  async updateProfile(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(UpdateUserSchema)) body: UpdateUserDto,
  ): Promise<UserResponseClass> {
    return this.users.update(ctx, ctx.userId!, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SESSIONS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste les sessions de l'utilisateur courant.
   *
   * Chaque session est marquée `isCurrent=true` si c'est celle qui émet
   * la requête — le frontend peut ainsi distinguer « cette session ».
   */
  @Get('sessions')
  @ApiOperation({
    summary: "Liste des sessions de l'utilisateur",
    description:
      'Retourne les sessions actives (ou toutes avec `includeRevoked=true`). ' +
      'La session courante porte `isCurrent=true`.',
  })
  @ApiQuery({
    name: 'includeRevoked',
    required: false,
    type: Boolean,
    description: "Inclure l'historique des sessions révoquées.",
  })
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
   * Révoque toutes les sessions de l'utilisateur **sauf la session
   * courante** — « log out everywhere else ».
   */
  @Delete('sessions')
  @ApiOperation({
    summary: 'Déconnecter tous les autres appareils',
    description:
      "Révoque toutes les sessions actives de l'utilisateur sauf la session " +
      "courante. Utile après détection d'une compromission.",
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
   * Révoque une session précise de l'utilisateur.
   *
   * Si l'utilisateur révoque sa session courante, elle sera invalide à
   * la prochaine requête (équivalent d'un logout).
   */
  @Delete('sessions/:id')
  @ApiOperation({
    summary: 'Révoquer une session',
    description:
      'Révoque la session identifiée par `id`. Retourne 404 si la session ' +
      "n'existe pas ou n'appartient pas à l'utilisateur.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: RevokeSessionRequest, required: false })
  @ApiResponse({ status: 200, type: SessionResponseDto })
  @ApiResponse({ status: 404, description: 'Session introuvable' })
  async revokeSession(
    @CurrentContext() ctx: RequestContext,
    @Param('id') id: string,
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
}
