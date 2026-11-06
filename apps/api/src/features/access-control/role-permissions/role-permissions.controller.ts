/**
 * Rôle : Contrôleur HTTP **lecture seule** du set de permissions d'un
 * rôle — `GET /v1/access/roles/:roleId/permissions`.
 *
 * ⚠️ **Une seule route exposée** — la mutation bulk passe par
 *    `PUT /v1/access/roles/:id/permissions` (dans `RolesController`).
 *    Ce contrôleur est **en lecture seule**. Pas de `POST`, `PATCH`,
 *    `DELETE` ici — ce serait une duplication de la voie de mutation
 *    (déjà couverte par `RolesController`).
 *
 * ⚠️ **Base path partagé avec `RolesController`** —
 *    `@Controller('access/roles')` sur les deux contrôleurs. Ce n'est
 *    PAS un conflit :
 *      - `RolesController` : `GET /:id` (route à 3 segments)
 *      - `RolePermissionsController` : `GET /:roleId/permissions`
 *        (route à 4 segments, dernier segment statique)
 *    NestJS résout via la spécificité du path (plus de segments
 *    statiques = plus spécifique), pas via l'ordre d'enregistrement.
 *    Les deux routes coexistent sans collision.
 *
 * ⚠️ **`SessionGuard`-only** — pas de `@UseGuards` local, pas de
 *    `@RequirePermission` :
 *      - `SessionGuard` (global) est actif — `ctx.userId` requis.
 *      - `OrganizationGuard` (global) est **no-op** (pas de
 *        `:organizationId` dans le path → `ctx.membershipId = null`).
 *      - `PermissionsGuard` (global) est **no-op** (pas de
 *        `@RequirePermission`, et `ctx.membershipId = null`).
 *    Le contrôle d'accès réel est :
 *      - l'appartenance au périmètre RLS pour les rôles custom
 *        (via `RolesRepository.findById` → 404 si hors périmètre) ;
 *      - la lecture universelle pour les rôles système (catalogue
 *        public).
 *
 * ⚠️ **Aucun `@RequirePermission`** — la lecture du catalogue de
 *    permissions d'un rôle est nécessaire pour construire l'UI de
 *    gestion des rôles (afficher les cases à cocher). Ce n'est PAS
 *    une donnée sensible — c'est une méta-information sur la
 *    structure du produit, pas sur les données d'une organisation.
 *
 * Dépend de :
 *   - `./role-permissions.service.ts`
 *   - `./role-permissions.dto.ts` (`RolePermissionsResponseDto`)
 *   - `../../../common/decorators/current-context.decorator.ts`
 *
 * Ressources DB touchées : `roles`, `role_permissions` (via service →
 *   repos).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { RolePermissionsResponseDto } from './role-permissions.dto';
import { RolePermissionsService } from './role-permissions.service';

/**
 * Contrôleur HTTP lecture seule du set de permissions d'un rôle.
 *
 * **Une seule route** :
 *   - `GET /v1/access/roles/:roleId/permissions` — liste des codes
 *     de permission assignés au rôle (triés alphabétiquement).
 */
@ApiTags('access/role-permissions')
@ApiCookieAuth('sessionCookie')
@Controller('access/roles')
export class RolePermissionsController {
  constructor(private readonly svc: RolePermissionsService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // GET /:roleId/permissions — lecture seule
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne la liste des codes de permission assignés à un rôle.
   *
   * **Contrat** :
   *   - `permissionCodes` triés alphabétiquement (par le repo,
   *     `ORDER BY permission_code ASC`).
   *   - Tableau vide `[]` si le rôle existe mais n'a aucune
   *     permission assignée (état « rôle coquille », valide).
   *   - 404 si le rôle est introuvable ou hors périmètre RLS.
   *
   * ⚠️ **La réponse du GET et celle du PUT `/roles/:id/permissions`
   *    partagent le même format `{ roleId, permissionCodes[] }`** —
   *    le frontend peut traiter les deux avec le même code (voir
   *    JSDoc du DTO `RolePermissionsResponseDto`).
   *
   * ⚠️ **Aucune pagination** — un rôle porte au plus 36 permissions
   *    (catalogue entier). La liste complète tient dans un payload
   *    trivial.
   *
   * @param ctx    Contexte tenant — `userId` posé par `SessionGuard`
   * @param roleId UUID du rôle (système ou custom)
   * @returns `{ roleId, permissionCodes[] }`
   *
   * @throws NotFoundException (404, `roles.not_found`) si le rôle
   *         n'existe pas, ou s'il est hors du périmètre RLS (rôle
   *         custom d'une org dont l'appelant n'est pas membre)
   */
  @Get(':roleId/permissions')
  @ApiOperation({
    summary: 'Permissions d’un rôle',
    description:
      'Retourne la liste des codes de permission assignés au rôle ' +
      'identifié par `:roleId`, triés alphabétiquement. Renvoie un ' +
      'tableau vide si le rôle existe sans permission. La modification ' +
      'se fait via PUT /v1/access/roles/:id/permissions (rôle custom ' +
      'uniquement — les rôles système sont immuables).',
  })
  @ApiParam({
    name: 'roleId',
    format: 'uuid',
    description: 'UUID du rôle (système ou custom)',
  })
  @ApiResponse({
    status: 200,
    type: RolePermissionsResponseDto,
    description: 'Codes de permission du rôle (triés alphabétiquement)',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 404,
    description: 'Rôle introuvable ou hors du périmètre RLS',
  })
  async listByRole(
    @CurrentContext() ctx: RequestContext,
    @Param('roleId') roleId: string,
  ): Promise<RolePermissionsResponseDto> {
    return this.svc.listByRole(ctx, roleId);
  }
}
