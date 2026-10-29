/**
 * Rôle : Dépôt SQL de la table `organizations`. Seul point d'accès SQL à
 * `organizations` depuis l'API. Toutes les requêtes passent par
 * `TenantContextRunner` (RLS multi-tenant appliquée par la base).
 *
 * ⚠️ **Particularité RLS** : `organizations` porte DEUX policies
 *    (migration 0024) :
 *    - `organizations_org_isolation` → `id = ANY(app_organization_ids())` :
 *      un user ne voit que les orgs où il est membre.
 *    - `organizations_public_read` → `(is_marketplace_public AND
 *      closed_at IS NULL) OR id = ANY(app_organization_ids())` : toute
 *      org publiée est lisible publiquement (marketplace).
 *
 * ⚠️ **`findByIdSystem`** utilise `queryOneAsSystem` (pool admin,
 *    `row_security = off`) pour lire des orgs NON publiées depuis les
 *    endpoints publics (`invitation preview`, `accept`). Réservé aux
 *    lookups par jeton — JAMAIS pour une lecture session-utilisateur.
 *
 * ⚠️ **`findBySlug`** passe par `queryOne` (RLS normale) : la policy
 *    `organizations_public_read` autorise la lecture si l'org est
 *    publiée. Un slug inconnu OU non publié retourne `null` — le
 *    service mappe en 404.
 *
 * ⚠️ **`update` / `updateBranding`** utilisent une **whitelist stricte**
 *    de colonnes modifiables (`BRANDING_COLUMNS` / `PROFILE_COLUMNS`).
 *    Les colonnes `kind`, `countryCode`, `baseCurrency`, `createdBy`,
 *    `rowVersion`, `verificationStatus` ne sont **jamais** acceptées
 *    en écriture — protéger l'immuabilité fiscale et l'audit.
 *
 * ⚠️ **`rowVersion`** : incrémenté par le trigger
 *    `organizations_row_version`. `update` et `updateBranding`
 *    **n'utilisent PAS** le verrou optimiste (mutations admin rares et
 *    sérialisées par `AuditInterceptor`) — mais le champ est exposé en
 *    lecture pour permettre au frontend de détecter une édition
 *    concurrente.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *   - `apps/api/src/common/pagination/cursor.ts` (`buildCursorClause`, `encodeCursor`)
 *   - `./organizations.dto.ts` (`OrganizationKind`, `VerificationStatus`,
 *     `ListOrganizationsQuery`, `UpdateOrganizationDto`,
 *     `UpdateOrganizationBrandingDto`, `PublishOrganizationDto`)
 *
 * Ressources DB touchées : `organizations` (lecture + écriture),
 *   `organization_memberships` (jointure dans `listStaffForUser`).
 *
 * À respecter :
 *   - Jamais d'interpolation : toujours `$1`, `$2`, … — protection
 *     contre l'injection SQL et préservation de la RLS.
 *   - `SELECT` explicite des colonnes — jamais `SELECT *` (évite
 *     d'exposer accidentellement une future colonne sensible).
 *   - Un `UPDATE` ne touche qu'une organisation (`WHERE id = $n`) — pas
 *     de risque de mutation de masse.
 *   - Les erreurs PG ne sont PAS catchées ici : elles remontent au
 *     service, qui les traduit (ou laisse le filtre global mapper via
 *     `SQLSTATE_TO_HTTP`).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access` (structure de base)
 *   - `0013_cemac_multicountry` (fiscal_years_start_month)
 *   - `0024_organization_marketplace` (branding + marketplace)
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
  ListOrganizationsQuery,
  OrganizationKind,
  PublishOrganizationDto,
  UpdateOrganizationBrandingDto,
  UpdateOrganizationDto,
  VerificationStatus,
} from './organizations.dto';

/**
 * Row typée d'une organisation, telle que retournée par les SELECT.
 *
 * Contient **toutes** les colonnes de `organizations` (0003 + 0024).
 * Aucun champ sensible (aucun secret, aucun hash) — la table ne porte
 * que des données métier + audit.
 */
export interface OrganizationsRow {
  id: string;
  kind: OrganizationKind;
  legalName: string;
  tradeName: string | null;
  sector: string | null;
  countryCode: string;
  region: string | null;
  city: string | null;
  address: string | null;
  baseCurrency: string;
  verificationStatus: VerificationStatus;
  verifiedAt: Date | null;
  requireDeclarationReview: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
  closedBy: string | null;
  closedReason: string | null;
  taxAuthorityId: string | null;
  taxCentreId: string | null;
  fiscalYearStartMonth: number;
  accountPlanId: string | null;
  rowVersion: number;
  // ── Branding & marketplace (0024) ──────────────────────────────────
  slug: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  loginHeroText: string | null;
  loginBackgroundUrl: string | null;
  theme: Record<string, unknown>;
  isMarketplacePublic: boolean;
  isFeatured: boolean;
  sortOrder: number;
  marketplacePublishedAt: Date | null;
}

/** Colonnes sélectionnées par les SELECT du dépôt. */
const SELECT_COLUMNS = `
  id,
  kind::text                                AS kind,
  legal_name                                AS "legalName",
  trade_name                                AS "tradeName",
  sector,
  country_code                              AS "countryCode",
  region,
  city,
  address,
  base_currency                             AS "baseCurrency",
  verification_status::text                 AS "verificationStatus",
  verified_at                               AS "verifiedAt",
  require_declaration_review                AS "requireDeclarationReview",
  created_by                                AS "createdBy",
  created_at                                AS "createdAt",
  updated_at                                AS "updatedAt",
  closed_at                                 AS "closedAt",
  closed_by                                 AS "closedBy",
  closed_reason                             AS "closedReason",
  tax_authority_id                          AS "taxAuthorityId",
  tax_centre_id                             AS "taxCentreId",
  fiscal_year_start_month                   AS "fiscalYearStartMonth",
  account_plan_id                           AS "accountPlanId",
  row_version                               AS "rowVersion",
  slug,
  logo_url                                  AS "logoUrl",
  cover_url                                 AS "coverUrl",
  website_url                               AS "websiteUrl",
  contact_email                             AS "contactEmail",
  contact_phone                             AS "contactPhone",
  short_description                         AS "shortDescription",
  long_description                          AS "longDescription",
  login_hero_text                           AS "loginHeroText",
  login_background_url                      AS "loginBackgroundUrl",
  theme,
  is_marketplace_public                     AS "isMarketplacePublic",
  is_featured                               AS "isFeatured",
  sort_order                                AS "sortOrder",
  marketplace_published_at                  AS "marketplacePublishedAt"
`;

/** Whitelist des colonnes modifiables via `update` (profil fiscal). */
const PROFILE_COLUMNS: Record<keyof UpdateOrganizationDto, string> = {
  legalName: 'legal_name',
  tradeName: 'trade_name',
  sector: 'sector',
  region: 'region',
  city: 'city',
  address: 'address',
  fiscalYearStartMonth: 'fiscal_year_start_month',
  requireDeclarationReview: 'require_declaration_review',
  taxAuthorityId: 'tax_authority_id',
  taxCentreId: 'tax_centre_id',
};

/** Whitelist des colonnes modifiables via `updateBranding`. */
const BRANDING_COLUMNS: Record<keyof UpdateOrganizationBrandingDto, string> = {
  slug: 'slug',
  logoUrl: 'logo_url',
  coverUrl: 'cover_url',
  websiteUrl: 'website_url',
  contactEmail: 'contact_email',
  contactPhone: 'contact_phone',
  shortDescription: 'short_description',
  longDescription: 'long_description',
  loginHeroText: 'login_hero_text',
  loginBackgroundUrl: 'login_background_url',
  theme: 'theme',
};

/**
 * Dépôt SQL de `organizations`.
 */
@Injectable()
export class OrganizationsRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche une organisation par ID (RLS normale). Retourne une org
   * uniquement si elle est dans `app_organization_ids()` OU publiée
   * (`is_marketplace_public = true AND closed_at IS NULL`).
   *
   * @param ctx Contexte tenant
   * @param id  UUID de l'organisation
   * @returns La row, ou `null` si introuvable ou hors périmètre RLS
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationsRow | null> {
    return this.queryOne<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organizations
        WHERE id = $1`,
      [id],
    );
  }

  /**
   * Cherche une organisation par ID en **contournant la RLS** (pool
   * admin, `row_security = off`).
   *
   * ⚠️ **Usage strictement limité** aux endpoints PUBLICS :
   *    - `POST /v1/invitations/:token/preview` (résolution de l'org
   *      émettrice même non publiée)
   *    - `POST /v1/invitations/:token/accept` (idem)
   *
   * ⚠️ **JAMAIS** pour une lecture liée à la session utilisateur —
   *    utiliser `findById` dans ce cas (la RLS est la défense en
   *    profondeur contre les IDOR).
   *
   * @param _ctx Ignoré (bypass RLS)
   * @param id   UUID de l'organisation
   * @returns La row, ou `null` si introuvable
   */
  async findByIdSystem(
    _ctx: TenantContext,
    id: string,
  ): Promise<OrganizationsRow | null> {
    return this.queryOneAsSystem<OrganizationsRow>(
      `SELECT ${SELECT_COLUMNS}
         FROM organizations
        WHERE id = $1`,
      [id],
    );
  }

  /**
   * Cherche une organisation par slug. Passe par la RLS normale — un
   * slug d'org NON publiée retourne `null` pour un user qui n'est pas
   * membre (protection marketplace).
   *
   * @param ctx  Contexte tenant
   * @param slug Slug URL-safe (format `[a-z0-9-]`, unique parmi les
   *             orgs actives)
   * @returns La row, ou `null` si le slug n'existe pas ou n'est pas
   *          accessible
   */
  async findBySlug(
    ctx: TenantContext,
    slug: string,
  ): Promise<OrganizationsRow | null> {
    return this.queryOne<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organizations
        WHERE slug = $1
          AND closed_at IS NULL`,
      [slug],
    );
  }

  /**
   * Liste paginée avec filtres admin. Tri keyset `(created_at DESC,
   * id DESC)`.
   *
   * ⚠️ Réservé aux admins plateforme (`platform.manage_users`) — la
   *    RLS ne filtre pas par défaut (les admins voient toutes les orgs).
   *
   * ⚠️ `q` fait un ILIKE sur `legal_name` + `trade_name` + `sector`.
   *    Sans index trigram en dev → scan séquentiel, acceptable
   *    jusqu'à ~50k orgs.
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination
   * @returns `{ rows, nextCursor }` — `nextCursor` null si dernière page
   */
  async list(
    ctx: TenantContext,
    query: ListOrganizationsQuery,
  ): Promise<{ rows: OrganizationsRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (!query.includeClosed) {
      where.push('closed_at IS NULL');
    }
    if (query.kind) {
      where.push(`kind = ${addParam(query.kind)}::organization_kind`);
    }
    if (query.verificationStatus) {
      where.push(
        `verification_status = ${addParam(query.verificationStatus)}::verification_status`,
      );
    }
    if (query.countryCode) {
      where.push(`country_code = ${addParam(query.countryCode)}`);
    }
    if (query.q) {
      const pattern = `%${query.q.replace(/[%_]/g, '\\$&')}%`;
      const p = addParam(pattern);
      where.push(
        `(legal_name ILIKE ${p} ESCAPE '\\' ` +
          `OR trade_name ILIKE ${p} ESCAPE '\\' ` +
          `OR sector ILIKE ${p} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1);
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.query<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organizations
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

  /**
   * Liste les organisations dont l'utilisateur est **staff actif**
   * (utilisé par `GET /v1/me/organizations`).
   *
   * ⚠️ RLS : `ctx.organizationIds` doit contenir les orgs du user pour
   *    que la jointure sur `organizations` retourne des lignes. Sinon
   *    seul un sous-ensemble (orgs publiées) est visible.
   *
   * @param ctx    Contexte tenant
   * @param userId UUID du compte
   */
  async listStaffForUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<OrganizationsRow[]> {
    return this.query<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS.replace(/^  /gm, '  o.').replace(/,\n/g, ',\n  o.')}
         FROM organizations o
         JOIN organization_memberships m ON m.organization_id = o.id
        WHERE m.user_id = $1
          AND m.status = 'active'
          AND o.closed_at IS NULL
        ORDER BY o.created_at DESC`,
      [userId],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une organisation (utilisé par `CreateOrganizationUseCase` et
   * `RegisterUseCase` pour l'org personnelle d'un contribuable individuel).
   *
   * L'appelant DOIT fournir `ctx.userId = input.createdBy` (RLS exige
   * que l'utilisateur soit connu pour l'INSERT).
   *
   * @param ctx   Contexte tenant
   * @param input Champs requis + optionnels
   * @returns La row créée
   * @throws Error si l'INSERT ne retourne pas de ligne (anormal — bug
   *         de schéma ou de policy RLS)
   */
  async create(
    ctx: TenantContext,
    input: {
      kind: OrganizationKind;
      legalName: string;
      tradeName?: string | null;
      sector?: string | null;
      countryCode: string;
      region?: string | null;
      city?: string | null;
      address?: string | null;
      baseCurrency: string;
      createdBy: string;
      fiscalYearStartMonth?: number;
    },
  ): Promise<OrganizationsRow> {
    const row = await this.queryOne<OrganizationsRow>(
      ctx,
      `INSERT INTO organizations
         (kind, legal_name, trade_name, sector, country_code, region, city,
          address, base_currency, created_by, fiscal_year_start_month)
       VALUES ($1::organization_kind, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.kind,
        input.legalName,
        input.tradeName ?? null,
        input.sector ?? null,
        input.countryCode,
        input.region ?? null,
        input.city ?? null,
        input.address ?? null,
        input.baseCurrency,
        input.createdBy,
        input.fiscalYearStartMonth ?? 1,
      ],
    );
    if (!row) {
      throw new Error('organizations: INSERT sans RETURNING');
    }
    return row;
  }

  /**
   * Met à jour partiellement le profil fiscal (patch partiel via
   * `PATCH /v1/organizations/:organizationId`).
   *
   * Whitelist stricte (`PROFILE_COLUMNS`). Aucun autre champ n'est
   * modifiable par cette méthode. `updated_at` est bumpé par le trigger
   * `organizations_set_updated_at`.
   *
   * @returns La row mise à jour, ou `null` si l'org n'existe pas ou est
   *          fermée
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateOrganizationDto,
  ): Promise<OrganizationsRow | null> {
    const setClauses: string[] = [];
    const params: unknown[] = [];
    const addParam = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    for (const [key, column] of Object.entries(PROFILE_COLUMNS)) {
      const value = (dto as Record<string, unknown>)[key];
      if (value !== undefined) {
        setClauses.push(`${column} = ${addParam(value)}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(ctx, id);
    }

    const idParam = addParam(id);
    return this.queryOne<OrganizationsRow>(
      ctx,
      `UPDATE organizations
          SET ${setClauses.join(', ')},
              updated_at = now()
        WHERE id = ${idParam}
          AND closed_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Met à jour les colonnes de branding (whitelist stricte
   * `BRANDING_COLUMNS`).
   *
   * ⚠️ **Unicité slug** : si `slug` fourni et déjà pris → SQLSTATE
   *    23505 → 409 Conflict (mappé par le filtre global).
   *
   * ⚠️ **Slug null interdit si org publiée** (CHECK DB
   *    `organizations_public_needs_slug`).
   *
   * @returns La row mise à jour, ou `null` si l'org n'existe pas ou est
   *          fermée
   */
  async updateBranding(
    ctx: TenantContext,
    id: string,
    dto: UpdateOrganizationBrandingDto,
  ): Promise<OrganizationsRow | null> {
    const setClauses: string[] = [];
    const params: unknown[] = [];
    const addParam = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    for (const [key, column] of Object.entries(BRANDING_COLUMNS)) {
      const value = (dto as Record<string, unknown>)[key];
      if (value !== undefined) {
        setClauses.push(`${column} = ${addParam(value)}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(ctx, id);
    }

    const idParam = addParam(id);
    return this.queryOne<OrganizationsRow>(
      ctx,
      `UPDATE organizations
          SET ${setClauses.join(', ')},
              updated_at = now()
        WHERE id = ${idParam}
          AND closed_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Bascule la publication marketplace (trigger
   * `organizations_marketplace_publish_guard` gère
   * `marketplace_published_at`).
   *
   * ⚠️ Le trigger ne se déclenche que sur transition false → true
   *    (publication) ou true → false (dépublication). Republier une org
   *    déjà publique ne modifie pas `marketplace_published_at`.
   *
   * @returns La row mise à jour, ou `null` si l'org n'existe pas ou est
   *          fermée
   */
  async setMarketplacePublished(
    ctx: TenantContext,
    id: string,
    dto: PublishOrganizationDto,
  ): Promise<OrganizationsRow | null> {
    const params: unknown[] = [dto.publish];
    const sets = ['is_marketplace_public = $1', 'updated_at = now()'];

    if (dto.isFeatured !== undefined) {
      params.push(dto.isFeatured);
      sets.push(`is_featured = $${params.length}`);
    }
    if (dto.sortOrder !== undefined) {
      params.push(dto.sortOrder);
      sets.push(`sort_order = $${params.length}`);
    }

    params.push(id);
    const idParam = `$${params.length}`;

    return this.queryOne<OrganizationsRow>(
      ctx,
      `UPDATE organizations
          SET ${sets.join(', ')}
        WHERE id = ${idParam}
          AND closed_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Ferme logiquement une organisation (soft-delete).
   *
   * L'UPDATE ne touche QUE `closed_at`, `closed_by`, `closed_reason`,
   * `updated_at`. Les triggers DB gèrent la cascade :
   *   - `organizations_close_identifiers` → `organization_identifiers.active=FALSE`
   *   - `organizations_close_pending_invitations` → révocation invitations pending
   *
   * ⚠️ **Idempotent** : ne touche pas une org déjà fermée
   *    (`WHERE closed_at IS NULL`). Retourne `null` si déjà fermée ou
   *    introuvable → 404 côté service.
   *
   * ⚠️ **RLS** : l'UPDATE nécessite `id = ANY(app_organization_ids())`.
   *    `ctx.organizationIds` doit contenir l'org cible (posé par
   *    `OrganizationGuard`).
   *
   * @returns La row mise à jour (avec `closedAt`/`closedBy`/`closedReason`
   *          non null), ou `null` si introuvable/déjà fermée
   */
  async softClose(
    ctx: TenantContext,
    id: string,
    closedBy: string,
    closedReason: string | null,
  ): Promise<OrganizationsRow | null> {
    return this.queryOne<OrganizationsRow>(
      ctx,
      `UPDATE organizations
          SET closed_at     = now(),
              closed_by     = $1,
              closed_reason = $2,
              updated_at    = now()
        WHERE id = $3
          AND closed_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      [closedBy, closedReason, id],
    );
  }
}
