/**
 * Rôle : Agrégat « mes organisations » — projection + sérialisation
 * (staff + client + fournisseur).
 *
 * ⚠️ **Fix RLS sur `/v1/me/*`** : `OrganizationGuard` est no-op (pas de
 *    `:organizationId` dans le path), donc `ctx.organizationIds = []`.
 *    Le JOIN `organizations × organization_memberships` retournerait
 *    0 ligne (RLS bloque tout sauf les orgs publiées).
 *
 *    Solution : pré-charger les IDs d'orgs accessibles via
 *    `repo.listUserOrgIds(ctx, userId)` (RLS-safe : policies
 *    `organization_memberships_self_read` et `business_parties_self_read`
 *    filtrées par `user_id = app_user_id()`),
 *    puis construire un `TenantContext` scopé pour `listForUser`.
 *
 * ⚠️ **Ne PAS construire un `RequestContext` complet** — le repo
 *    consomme `TenantContext`, pas la surface complète (`permissions`,
 *    `organizationId`, etc. n'ont pas de sens ici).
 *
 * ⚠️ **Un user peut apparaître DEUX FOIS** pour la même org (staff ET
 *    client). Le frontend doit router selon `kind`.
 *
 * Dépend de :
 *   - `./my-organizations.repository.ts`
 *   - `./my-organizations.dto.ts`
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 *   - `0030_organization_memberships_self_read`
 */

import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListMyOrganizationsResponseDto,
  MyOrganizationActivityEventDto,
  MyOrganizationItemDto,
} from './my-organizations.dto';
import {
  MyOrganizationsRepository,
  type MyOrganizationRow,
} from './my-organizations.repository';

@Injectable()
export class MyOrganizationsService {
  private readonly logger = new Logger(MyOrganizationsService.name);

  constructor(private readonly repo: MyOrganizationsRepository) {}

  /**
   * Liste toutes les organisations accessibles au compte authentifié
   * (staff + client + fournisseur).
   *
   * ⚠️ Le tri est appliqué par le repo (`joinedAt DESC, displayName ASC`).
   *
   * @param ctx Contexte tenant self-service (`{ userId, organizationIds: [] }`)
   * @throws UnauthorizedException (401) si `ctx.userId` absent
   */
  async list(ctx: TenantContext): Promise<ListMyOrganizationsResponseDto> {
    if (!ctx.userId) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/auth-required',
        title: 'Authentification requise',
        status: 401,
        code: 'auth.required',
      });
    }

    // 1. Charge les IDs d'orgs accessibles (RLS-safe)
    const orgIds = await this.repo.listUserOrgIds(ctx, ctx.userId);

    // 2. Contexte scopé pour le JOIN sur `organizations`
    const scopedCtx: TenantContext = {
      userId: ctx.userId,
      organizationIds: orgIds,
    };

    // 3. Liste agrégée staff + client + fournisseur
    const rows = await this.repo.listForUser(scopedCtx, ctx.userId);

    this.logger.debug(
      `Mes organisations (user=${ctx.userId}, ${rows.length} entrées, ` +
        `${orgIds.length} orgs distinctes)`,
    );

    const recentActivity =
      orgIds.length > 0
        ? await this.repo.listRecentActivity(scopedCtx, ctx.userId)
        : [];

    return {
      items: rows.map((r) => this.toItem(r)),
      recentActivity: recentActivity.map(
        (event): MyOrganizationActivityEventDto => ({
          ...event,
          occurredAt: event.occurredAt.toISOString(),
        }),
      ),
    };
  }

  /**
   * Mapping `MyOrganizationRow → MyOrganizationItemDto`.
   * `joinedAt` converti en ISO string.
   */
  private toItem(row: MyOrganizationRow): MyOrganizationItemDto {
    return {
      id: row.id,
      slug: row.slug,
      displayName: row.displayName,
      logoUrl: row.logoUrl,
      coverUrl: row.coverUrl,
      countryCode: row.countryCode,
      kind: row.kind,
      status: row.status,
      joinedAt: row.joinedAt.toISOString(),
      roleCode: row.roleCode,
      details: row.details,
      overview: row.overview,
    };
  }
}
