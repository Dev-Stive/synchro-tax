/**
 * Rôle : Dépôt SQL de la vue « mes organisations ». Deux SELECT agrégés par
 * UNION ALL.
 *
 * ⚠️ Les policies RLS de `organization_memberships` et `business_parties`
 *    autorisent déjà l'auto-lecture (`user_id = app_user_id()`).
 *
 * Dépend de : SqlRepository
 * Ressources DB touchées : organization_memberships, business_parties,
 *   organizations, access_grants, roles
 * Migration d'origine : 0024
 */

import { Injectable } from '@nestjs/common';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { MyOrganizationKind } from './my-organizations.dto';

export interface MyOrganizationRow {
  id: string;
  slug: string | null;
  displayName: string;
  logoUrl: string | null;
  countryCode: string;
  kind: MyOrganizationKind;
  status: string;
  joinedAt: Date;
  roleCode: string | null;
}

@Injectable()
export class MyOrganizationsRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Liste les organisations d'un compte, tous modes confondus.
   *
   * @param ctx    Contexte tenant (`{ userId, organizationIds: [] }`)
   * @param userId UUID du compte
   */
  async listForUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<MyOrganizationRow[]> {
    return this.query<MyOrganizationRow>(
      ctx,
      `SELECT o.id,
              o.slug,
              COALESCE(o.trade_name, o.legal_name) AS "displayName",
              o.logo_url                            AS "logoUrl",
              o.country_code                        AS "countryCode",
              'staff'::text                         AS "kind",
              m.status::text                       AS status,
              m.joined_at                           AS "joinedAt",
              (SELECT r.code FROM access_grants ag
                 JOIN roles r ON r.id = ag.role_id
                WHERE ag.membership_id = m.id AND ag.status = 'active'
                ORDER BY ag.granted_at ASC LIMIT 1) AS "roleCode"
         FROM organization_memberships m
         JOIN organizations o ON o.id = m.organization_id
        WHERE m.user_id = $1
          AND m.status = 'active'
          AND o.closed_at IS NULL

       UNION ALL

       SELECT o.id,
              o.slug,
              COALESCE(o.trade_name, o.legal_name) AS "displayName",
              o.logo_url                            AS "logoUrl",
              o.country_code                        AS "countryCode",
              CASE WHEN bp.is_customer AND NOT bp.is_supplier THEN 'customer'
                   WHEN bp.is_supplier AND NOT bp.is_customer THEN 'supplier'
                   ELSE 'customer' END                AS "kind",
              'active'::text                        AS status,
              COALESCE(bp.signup_at, bp.created_at) AS "joinedAt",
              NULL::text                            AS "roleCode"
         FROM business_parties bp
         JOIN organizations o ON o.id = bp.organization_id
        WHERE bp.user_id = $1
          AND bp.archived_at IS NULL
          AND o.closed_at IS NULL

        ORDER BY "joinedAt" DESC, "displayName" ASC`,
      [userId],
    );
  }

  /**
   * Charge les IDs des organisations accessibles à l'utilisateur (staff
   * ou client/fournisseur), SANS joindre `organizations` — donc RLS-safe
   * même avec `ctx.organizationIds = []` :
   *   - `organization_memberships` : policy `user_id = app.user_id`
   *   - `business_parties` : policy `user_id = app.user_id`
   *
   * Utilisé par `MyOrganizationsService.list()` pour peupler
   * `ctx.organizationIds` avant le JOIN dans `listForUser()`.
   */
  async listUserOrgIds(ctx: TenantContext, userId: string): Promise<string[]> {
    const rows = await this.query<{ organizationId: string }>(
      ctx,
      `SELECT DISTINCT organization_id AS "organizationId"
         FROM organization_memberships
        WHERE user_id = $1 AND status = 'active'
       UNION
       SELECT DISTINCT organization_id AS "organizationId"
         FROM business_parties
        WHERE user_id = $1 AND archived_at IS NULL`,
      [userId],
    );
    return rows.map((r) => r.organizationId);
  }
}
