/**
 * Rôle : Contrôleur HTTP d'administration des utilisateurs, sous
 * `/v1/platform/users`. Toutes les routes exigent un rôle plateforme
 * (`PlatformRoleGuard`) ; la vérification fine (`platform_admin` vs
 * `support_agent`) est faite par le service via le motif du changement
 * de statut.
 *
 * ⚠️ Ce contrôleur n'expose PAS les routes self-service (`GET /v1/me`,
 *    `PATCH /v1/me`). Celles-ci vivent dans un contrôleur dédié
 *    (`me.controller.ts`, à générer en Étape 2-bis) qui n'exige qu'une
 *    session (`SessionGuard`).
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/users/users.service.ts`
 *   - `apps/api/src/features/auth/users/users.dto.ts`
 *   - `apps/api/src/common/guards/session.guard.ts` (global, via APP_GUARD)
 *   - `apps/api/src/common/guards/platform-role.guard.ts` (local)
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/common/decorators/public.decorator.ts`
 *
 * Ressources DB touchées : `users` (délégué au service).
 *
 * À implémenter :
 *   - `GET    /v1/platform/users`              → liste filtrée + paginée
 *   - `GET    /v1/platform/users/:id`          → détail
 *   - `PATCH  /v1/platform/users/:id`          → mise à jour partielle
 *   - `POST   /v1/platform/users/:id/status`   → changement de statut
 *   - `POST   /v1/platform/users/:id/anonymize`→ anonymisation RGPD
 *
 * À respecter :
 *   - `PlatformRoleGuard` appliqué LOCALEMENT (`@UseGuards`) — jamais
 *     via `APP_GUARD` (fuiterait sur les routes user).
 *   - `SessionGuard` (global via `APP_GUARD`) s'exécute avant et pose
 *     `ctx.userId` requis par `PlatformRoleGuard`.
 *   - Ne JAMAIS accepter `organizationId` dans le body — `users` est
 *     plateforme, aucune notion d'org.
 *   - Le path `:id` DOIT être un UUID (Zod côté pipe, avec
 *     `z.uuid()` — mais le pipe n'est pas appliqué au path ;
 *     on s'appuie sur la validation PostgreSQL `$1::uuid`).
 *   - OpenAPI : `@ApiCookieAuth('sessionCookie')` sur chaque méthode,
 *     `@ApiOperation`, `@ApiResponse`, `@ApiParam`.
 *   - `@RequirePermission('platform.manage_users')` documente la
 *     permission attendue — `PermissionsGuard` étant no-op sur les
 *     routes sans `:organizationId`, c'est `PlatformRoleGuard` qui
 *     filtre réellement. Le `code='platform.manage_users'` reste utile
 *     pour OpenAPI et pour une future extension de `PermissionsGuard`.
 *   - Pas de `@Public()` — toutes les routes exigent une session.
 *
 * Migrations d'origine : 0002_identity, 0003_organizations_access
 */

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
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

import { CurrentContext } from '../../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import {
  AnonymizeUserRequest,
  AnonymizeUserSchema,
  ChangeUserStatusRequest,
  ChangeUserStatusSchema,
  ListUsersQuerySchema,
  UpdateUserRequest,
  UpdateUserSchema,
  UserResponse as UserResponseClass,
  type AnonymizeUserDto,
  type ChangeUserStatusDto,
  type ListUsersQuery,
  type UpdateUserDto,
} from './users.dto';
import { UsersService } from './users.service';

/**
 * Contrôleur d'administration des utilisateurs (platform-level).
 *
 * Toutes les routes exigent une session valide (SessionGuard global)
 * ET un rôle plateforme actif (PlatformRoleGuard local).
 */
@ApiTags('platform/users')
@ApiCookieAuth('sessionCookie')
@Controller('platform/users')
@UseGuards(PlatformRoleGuard)
@RequirePermission('platform.manage_users')
export class PlatformUsersController {
  constructor(private readonly users: UsersService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LISTE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée des utilisateurs avec filtres.
   *
   * Pagination : curseur opaque (`nextCursor` dans la réponse). Pas
   * d'OFFSET — stable même en cas de mutations concurrentes.
   *
   * Filtres disponibles :
   *   - `status` (user_status)
   *   - `search` (ILIKE sur nom/email/téléphone)
   *   - `hasEmail` / `hasPhone` (booléens)
   *   - `locale`
   *   - `createdAfter` / `createdBefore` (ISO 8601)
   *   - `cursor` / `limit` (max 200, défaut 50)
   */
  @Get()
  @ApiOperation({
    summary: 'Liste paginée des utilisateurs',
    description:
      'Retourne les utilisateurs de la plateforme avec filtres et pagination ' +
      'par curseur. Les utilisateurs ne sont pas scopés par organisation : ' +
      '`users` est une table plateforme.',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [
      'pending_verification',
      'active',
      'locked',
      'disabled',
      'anonymized',
    ],
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Recherche ILIKE sur nom/email/téléphone',
  })
  @ApiQuery({ name: 'hasEmail', required: false, type: Boolean })
  @ApiQuery({ name: 'hasPhone', required: false, type: Boolean })
  @ApiQuery({ name: 'locale', required: false, type: String })
  @ApiQuery({
    name: 'createdAfter',
    required: false,
    type: String,
    description: 'ISO 8601',
  })
  @ApiQuery({
    name: 'createdBefore',
    required: false,
    type: String,
    description: 'ISO 8601',
  })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: '1–200, défaut 50',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste paginée',
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { $ref: '#/components/schemas/UserResponse' },
        },
        nextCursor: { type: 'string', nullable: true },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({ status: 403, description: 'Rôle plateforme requis' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListUsersQuerySchema))
    query: ListUsersQuery,
  ): Promise<{ items: UserResponseClass[]; nextCursor: string | null }> {
    return this.users.list(ctx, query);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DÉTAIL
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Détail d'un utilisateur par ID.
   *
   * @param ctx Contexte tenant (utilisé pour l'audit)
   * @param id  UUID de `users.id`
   */
  @Get(':id')
  @ApiOperation({
    summary: "Détail d'un utilisateur",
    description:
      "Retourne la fiche complète d'un utilisateur (sans champ sensible).",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  async get(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserResponseClass> {
    return this.users.findById(ctx, id);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MISE À JOUR
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour partiellement un utilisateur.
   *
   * Champs modifiables : `fullName`, `email`, `phoneE164`, `locale`.
   * Le `status` a son propre endpoint (`POST /:id/status`) pour
   * journaliser un motif.
   *
   * ⚠️ Modifier `email` ou `phoneE164` **efface** la vérification
   * associée (`email_verified_at`/`phone_verified_at` → NULL) : la
   * nouvelle valeur doit être re-vérifiée via `verify-contact.use-case`.
   */
  @Patch(':id')
  @ApiOperation({
    summary: "Mise à jour d'un utilisateur",
    description:
      'Met à jour `fullName`, `email`, `phoneE164` ou `locale`. ' +
      "Modifier l'email ou le téléphone efface leur vérification.",
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateUserRequest })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  @ApiResponse({ status: 409, description: 'Email ou téléphone déjà utilisé' })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateUserSchema)) body: UpdateUserDto,
  ): Promise<UserResponseClass> {
    return this.users.update(ctx, id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CHANGEMENT DE STATUT
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Change le statut d'un utilisateur (`active` / `locked` / `disabled`).
   *
   * Les transitions sont validées par le service :
   *   - `pending_verification` → `active` | `locked` | `disabled`
   *   - `active` → `locked` | `disabled`
   *   - `locked` → `active` | `disabled`
   *   - `disabled` → `active`
   *   - `anonymized` → aucune (terminal)
   */
  @Post(':id/status')
  @ApiOperation({
    summary: "Changement de statut d'un utilisateur",
    description:
      'Transitions autorisées : pending_verification→active/locked/disabled, ' +
      'active→locked/disabled, locked→active/disabled, disabled→active, ' +
      'anonymized→(aucune). Motif journalisé dans `audit_events`.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: ChangeUserStatusRequest })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 400, description: 'Transition invalide' })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  async changeStatus(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ChangeUserStatusSchema))
    body: ChangeUserStatusDto,
  ): Promise<UserResponseClass> {
    return this.users.changeStatus(ctx, id, body);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ANONYMISATION RGPD
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Anonymise définitivement un utilisateur (RGPD).
   *
   * Efface `email`, `phone_e164`, `password_hash`, `identity_provider`,
   * `identity_subject` et passe le statut à `anonymized`.
   * **Irréversible** — le motif est journalisé.
   */
  @Post(':id/anonymize')
  @ApiOperation({
    summary: 'Anonymisation RGPD (irréversible)',
    description:
      'Efface toutes les données personnelles et passe le statut à ' +
      '`anonymized`. Opération idempotente si déjà anonymisé.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AnonymizeUserRequest })
  @ApiResponse({ status: 200, type: UserResponseClass })
  @ApiResponse({ status: 404, description: 'Utilisateur introuvable' })
  async anonymize(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(AnonymizeUserSchema)) body: AnonymizeUserDto,
  ): Promise<UserResponseClass> {
    return this.users.anonymize(ctx, id, body);
  }
}
