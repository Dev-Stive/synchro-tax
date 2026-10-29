/**
 * Rôle : Contrôleur HTTP **plateforme** d'administration des organisations
 * — `GET /v1/platform/organizations` (liste globale, filtres, pagination).
 *
 * ⚠️ **Contrôleur plateforme, PAS org-scoped** :
 *    - `SessionGuard` (global) pose `ctx.userId`
 *    - `OrganizationGuard` (global) est **no-op** (pas de `:organizationId`
 *      dans le path) → `ctx.organizationId = null`, `ctx.membershipId = null`
 *    - `PlatformRoleGuard` (**local `@UseGuards`**) vérifie que l'utilisateur
 *      possède au moins un rôle `platform` actif (`platform_admin`,
 *      `support_agent`, etc.)
 *    - `PermissionsGuard` (global) est **no-op** car `ctx.membershipId = null`
 *      → le `@RequirePermission('platform.manage_users')` est documentaire
 *      uniquement (OpenAPI). L'enforcement réel passe par `PlatformRoleGuard`.
 *
 * ⚠️ **Pas de préfixe `v1/`** — le `main.ts` ajoute le préfixe global. La
 *    route effective est `/v1/platform/organizations`.
 *
 * ⚠️ **Aucun `@Public()`** — la plateforme exige une session valide.
 *
 * ⚠️ **Route sensible** : `list` retourne TOUTES les orgs de la
 *    plateforme, sans filtrage RLS (les admins voient tout). Exposer
 *    cette route à un simple membre staff fuiterait la liste complète
 *    → `PlatformRoleGuard` est obligatoire.
 *
 * Dépend de :
 *   - `./organizations.service.ts` (`list` — déjà généré en Vague 3)
 *   - `./organizations.dto.ts` (`ListOrganizationsQuerySchema`,
 *     `ListOrganizationsResponseDto`)
 *   - `../organizations.permissions.ts` (constante documentaire)
 *   - `apps/api/src/common/guards/platform-role.guard.ts` (guard local)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/common/decorators/require-permission.decorator.ts`
 *   - `apps/api/src/common/pipes/zod-validation.pipe.ts`
 *
 * Ressources DB touchées : `organizations` (via le service → repo).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 */

import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentContext } from '../../common/decorators/current-context.decorator';
import type { RequestContext } from '../../common/decorators/current-context.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ORGANIZATIONS_PERMISSIONS } from './organizations.permissions';
import {
  ListOrganizationsQuerySchema,
  ListOrganizationsResponseDto,
  ListOrganizationsQueryDto,
  type ListOrganizationsQuery,
} from './organizations/organizations.dto';
import { OrganizationsService } from './organizations/organizations.service';

/**
 * Contrôleur HTTP plateforme d'administration des organisations.
 *
 * Toutes les routes sont protégées par `PlatformRoleGuard` (local) —
 * `SessionGuard` (global) est exécuté avant pour poser `ctx.userId`.
 */
@ApiTags('platform/organizations')
@ApiCookieAuth('sessionCookie')
@Controller('platform/organizations')
@UseGuards(PlatformRoleGuard)
@RequirePermission(ORGANIZATIONS_PERMISSIONS.ORGANIZATION_READ)
export class PlatformOrganizationsController {
  constructor(private readonly svc: OrganizationsService) {}

  /**
   * Liste paginée de toutes les organisations de la plateforme.
   *
   * Filtres (`ListOrganizationsQuerySchema`) : `kind`,
   * `verificationStatus`, `countryCode`, `q` (ILIKE sur nom/secteur),
   * `includeClosed` (défaut `false` = orgs actives uniquement).
   *
   * Pagination keyset `(createdAt DESC, id DESC)` — curseur opaque
   * (`nextCursor` dans la réponse). Pas d'OFFSET (stable même en cas
   * de mutations concurrentes).
   *
   * @param ctx   Contexte tenant posé par `SessionGuard` + `PlatformRoleGuard`
   * @param query Filtres + pagination validés par `ZodValidationPipe`
   * @returns `{ items, nextCursor }` — `nextCursor` null si dernière page
   */
  @Get()
  @ApiOperation({
    summary: 'Liste globale des organisations (admin plateforme)',
    description:
      'Retourne toutes les organisations de la plateforme avec filtres ' +
      'et pagination. Réservé aux rôles plateforme actifs ' +
      '(`platform_admin`, `support_agent`, etc.).',
  })
  @ApiQuery({ type: ListOrganizationsQueryDto })
  @ApiResponse({
    status: 200,
    type: ListOrganizationsResponseDto,
    description: 'Liste paginée',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée' })
  @ApiResponse({
    status: 403,
    description: 'Aucun rôle plateforme actif',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListOrganizationsQuerySchema))
    query: ListOrganizationsQuery,
  ): Promise<ListOrganizationsResponseDto> {
    return this.svc.list(ctx, query);
  }
}
