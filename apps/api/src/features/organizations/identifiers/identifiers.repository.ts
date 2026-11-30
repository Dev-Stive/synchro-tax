/**
 * Rôle : Dépôt SQL de la table `organization_identifiers`. Seul point
 * d'accès SQL à la table depuis l'API.
 *
 * ⚠️ **Table org-scoped** — RLS filtre par
 *    `organization_id = ANY(app_organization_ids())`.
 *
 * ⚠️ **Unicité `(organization_id, scheme_code)`** — un seul
 *    identifiant par schéma et par org. Contrainte
 *    `organization_identifiers_organization_id_scheme_code_key`
 *    (0003) → 23505 → 409.
 *
 * ⚠️ **`is_primary` unique par org** — index
 *    `organization_identifiers_primary_key` UNIQUE WHERE is_primary
 *    → 23505 → 409.
 *
 * ⚠️ **`active`** est piloté par le trigger
 *    `organizations_close_identifiers` (migration 0003) — passe à
 *    `false` automatiquement quand l'organisation est clôturée. NE
 *    JAMAIS l'exposer en écriture côté service.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *   - `apps/api/src/common/pagination/cursor.ts`
 *   - `./identifiers.dto.ts`
 *
 * Ressources DB touchées : `organization_identifiers`.
 *
 * Migrations d'origine : `0003_organizations_access`
 */

import { Injectable } from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  CreateIdentifierDto,
  ListIdentifiersQuery,
  UpdateIdentifierDto,
  VerificationResult,
  VerificationSource,
} from './identifiers.dto';
import type { PlatformListOrganizationIdentifiersQuery } from '../platform.dto';

/**
 * Row typée d'un identifiant.
 */
export interface OrganizationIdentifiersRow {
  id: string;
  organizationId: string;
  schemeCode: string;
  value: string;
  verificationResult: VerificationResult;
  verificationSource: VerificationSource | null;
  verifiedAt: Date | null;
  isPrimary: boolean;
  active: boolean;
  createdAt: Date;
}

/** Colonnes sélectionnées par les SELECT du dépôt. */
const SELECT_COLUMNS = `
  id,
  organization_id       AS "organizationId",
  scheme_code           AS "schemeCode",
  value,
  verification_result::text AS "verificationResult",
  verification_source::text AS "verificationSource",
  verified_at           AS "verifiedAt",
  is_primary            AS "isPrimary",
  active,
  created_at            AS "createdAt"
`;

@Injectable()
export class OrganizationIdentifiersRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche un identifiant par ID.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationIdentifiersRow | null> {
    return this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM organization_identifiers WHERE id = $1`,
      [id],
    );
  }

  /**
   * Charge un identifiant pour l'audit plateforme.
   *
   * @param id UUID de l'identifiant.
   * @returns Identifiant enrichi du nom lisible de l'organisation, ou `null`.
   * @remarks Le lookup contourne la RLS avec `queryOneAsSystem` puis le service
   * vérifie explicitement que l'identifiant appartient à l'organisation du path.
   */
  async findByIdForPlatform(
    ctx: TenantContext,
    id: string,
  ): Promise<
    (OrganizationIdentifiersRow & { organizationName: string }) | null
  > {
    return this.queryOne<
      OrganizationIdentifiersRow & { organizationName: string }
    >(
      ctx,
      `SELECT oi.id,
              oi.organization_id AS "organizationId",
              oi.scheme_code AS "schemeCode",
              oi.value,
              oi.verification_result::text AS "verificationResult",
              oi.verification_source::text AS "verificationSource",
              oi.verified_at AS "verifiedAt",
              oi.is_primary AS "isPrimary",
              oi.active,
              oi.created_at AS "createdAt",
              COALESCE(NULLIF(o.trade_name, ''), o.legal_name) AS "organizationName"
         FROM organization_identifiers oi
         JOIN organizations o ON o.id = oi.organization_id
        WHERE oi.id = $1`,
      [id],
    );
  }

  /**
   * Cherche un identifiant par schéma dans une organisation.
   */
  async findByScheme(
    ctx: TenantContext,
    organizationId: string,
    schemeCode: string,
  ): Promise<OrganizationIdentifiersRow | null> {
    return this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organization_identifiers
        WHERE organization_id = $1
          AND scheme_code = $2`,
      [organizationId, schemeCode],
    );
  }

  /**
   * Liste paginée des identifiants d'une organisation.
   */
  async findByOrganization(
    ctx: TenantContext,
    organizationId: string,
    query: ListIdentifiersQuery,
  ): Promise<{
    rows: OrganizationIdentifiersRow[];
    nextCursor: string | null;
  }> {
    const where: string[] = ['organization_id = $1'];
    const params: unknown[] = [organizationId];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.activeOnly) {
      where.push('active = TRUE');
    }
    if (query.schemeCode) {
      where.push(`scheme_code = ${addParam(query.schemeCode)}`);
    }
    if (query.result) {
      where.push(
        `verification_result = ${addParam(query.result)}::verification_result`,
      );
    }
    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1);

    const rows = await this.query<OrganizationIdentifiersRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organization_identifiers
        WHERE ${where.join(' AND ')}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null;

    return { rows: pageRows, nextCursor };
  }

  /**
   * Liste les identifiants de toutes les organisations pour l'audit
   * plateforme. Les identifiants inactifs restent visibles par défaut
   * afin de préserver l'historique de conformité.
   *
   * @param ctx Contexte plateforme autorisé.
   * @param query Filtres transversaux et pagination keyset.
   * @returns Une page d'identifiants et son curseur opaque.
   */
  async listForPlatform(
    ctx: TenantContext,
    organizationId: string,
    query: PlatformListOrganizationIdentifiersQuery,
  ): Promise<{
    rows: (OrganizationIdentifiersRow & { organizationName: string })[];
    nextCursor: string | null;
  }> {
    const where: string[] = ['organization_id = $1'];
    const params: unknown[] = [organizationId];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.activeOnly) {
      where.push('active = TRUE');
    }
    if (query.schemeCode) {
      where.push(`scheme_code = ${addParam(query.schemeCode)}`);
    }
    if (query.result) {
      where.push(
        `verification_result = ${addParam(query.result)}::verification_result`,
      );
    }
    if (query.q) {
      const pattern = `%${query.q.replace(/[\\%_]/g, '\\$&')}%`;
      const searchParam = addParam(pattern);
      where.push(
        `(scheme_code ILIKE ${searchParam} ESCAPE '\\' OR value ILIKE ${searchParam} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.query<
      OrganizationIdentifiersRow & { organizationName: string }
    >(
      ctx,
      `SELECT ${SELECT_COLUMNS}
             , (SELECT COALESCE(NULLIF(o.trade_name, ''), o.legal_name)
                  FROM organizations o
                 WHERE o.id = organization_identifiers.organization_id
               ) AS "organizationName"
         FROM organization_identifiers
         ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null;

    return { rows: pageRows, nextCursor };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée un identifiant pour une organisation.
   *
   * @throws Error si INSERT sans RETURNING
   */
  async create(
    ctx: TenantContext,
    organizationId: string,
    dto: CreateIdentifierDto,
  ): Promise<OrganizationIdentifiersRow> {
    const row = await this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `INSERT INTO organization_identifiers
         (organization_id, scheme_code, value, is_primary)
       VALUES ($1, $2, $3, $4)
       RETURNING ${SELECT_COLUMNS}`,
      [organizationId, dto.schemeCode, dto.value, dto.isPrimary],
    );
    if (!row) {
      throw new Error('organization_identifiers: INSERT sans RETURNING');
    }
    return row;
  }

  /**
   * Met à jour partiellement un identifiant.
   *
   * @returns La row mise à jour, ou `null` si introuvable
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateIdentifierDto,
  ): Promise<OrganizationIdentifiersRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    const addParam = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    if (dto.value !== undefined) {
      sets.push(`value = ${addParam(dto.value)}`);
    }
    if (dto.isPrimary !== undefined) {
      sets.push(`is_primary = ${addParam(dto.isPrimary)}`);
    }

    if (sets.length === 0) {
      return this.findById(ctx, id);
    }

    const idParam = addParam(id);
    return this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `UPDATE organization_identifiers
          SET ${sets.join(', ')}
        WHERE id = ${idParam}
          AND active = TRUE
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Enregistre le résultat d'une vérification sur un identifiant.
   *
   * ⚠️ Si `result='verified'`, `source` doit être non null (CHECK
   *    `organization_identifiers_verified_trace`). Le service valide
   *    avant l'appel.
   *
   * @returns La row mise à jour, ou `null` si introuvable
   */
  async setVerified(
    ctx: TenantContext,
    id: string,
    result: VerificationResult,
    source: VerificationSource | null,
  ): Promise<OrganizationIdentifiersRow | null> {
    const verifiedAt = result === 'verified' ? 'now()' : 'NULL';

    return this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `UPDATE organization_identifiers
          SET verification_result = $1::verification_result,
              verification_source = $2::verification_source,
              verified_at = ${verifiedAt}
        WHERE id = $3
          AND active = TRUE
        RETURNING ${SELECT_COLUMNS}`,
      [result, source, id],
    );
  }

  /**
   * Désactive un identifiant (soft-delete — l'historique reste en base).
   *
   * ⚠️ Ne PAS utiliser `DELETE` — `organization_identifiers` est
   *    référencée par des audits et doit rester consultable.
   *
   * @returns La row désactivée, ou `null` si introuvable ou déjà inactive
   */
  async deactivate(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationIdentifiersRow | null> {
    return this.queryOne<OrganizationIdentifiersRow>(
      ctx,
      `UPDATE organization_identifiers
          SET active = FALSE, is_primary = FALSE
        WHERE id = $1
          AND active = TRUE
        RETURNING ${SELECT_COLUMNS}`,
      [id],
    );
  }
}
