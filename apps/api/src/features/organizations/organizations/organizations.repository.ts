/**
 * Rôle : Dépôt SQL de `organizations`. Seul point d'accès SQL à la table.
 * Toutes les requêtes passent par `TenantContextRunner` (RLS appliquée
 * par la base).
 *
 * ⚠️ **`findByIdSystem` contourne la RLS** — appelé depuis les endpoints
 *    publics (invitation preview, accept) pour lire les métadonnées d'une
 *    organisation même non publique. Voir le JSDoc de la méthode.
 *
 * ⚠️ **`findBySlug`** : peut être appelé depuis la marketplace publique.
 *    La policy `organizations_public_read` (0024) autorise la lecture
 *    SELECT si `is_marketplace_public = true` — pas de bypass requis.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `organizations`
 *
 * À respecter :
 *   - SELECT explicite (jamais `SELECT *`).
 *   - `updateBranding` : whitelist stricte de colonnes (pas de `kind`,
 *     `legalName`, `countryCode`, etc.).
 *   - `row_version` incrémentée par trigger (`bump_row_version`) —
 *     `RETURNING` la récupère.
 *
 * Migrations d'origine : 0003_organizations_access, 0024_organization_marketplace
 */

import { Injectable } from '@nestjs/common';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Row typée d'une organisation. Inclut les colonnes de 0003 + celles
 * ajoutées par 0024 (branding + marketplace).
 */
export interface OrganizationsRow {
  id: string;
  kind: 'individual' | 'legal_entity';
  legalName: string;
  tradeName: string | null;
  sector: string | null;
  countryCode: string;
  region: string | null;
  city: string | null;
  address: string | null;
  baseCurrency: string;
  verificationStatus: string;
  verifiedAt: Date | null;
  requireDeclarationReview: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
  taxAuthorityId: string | null;
  taxCentreId: string | null;
  fiscalYearStartMonth: number;
  accountPlanId: string | null;
  rowVersion: number;
  // ── 0024 : identité visuelle + marketplace ────────────────────────────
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

/** Colonnes sélectionnées (jamais SELECT *). */
const SELECT_COLUMNS = `
  id,
  kind,
  legal_name                    AS "legalName",
  trade_name                    AS "tradeName",
  sector,
  country_code                  AS "countryCode",
  region,
  city,
  address,
  base_currency                 AS "baseCurrency",
  verification_status           AS "verificationStatus",
  verified_at                   AS "verifiedAt",
  require_declaration_review    AS "requireDeclarationReview",
  created_by                    AS "createdBy",
  created_at                    AS "createdAt",
  updated_at                    AS "updatedAt",
  closed_at                     AS "closedAt",
  tax_authority_id              AS "taxAuthorityId",
  tax_centre_id                 AS "taxCentreId",
  fiscal_year_start_month       AS "fiscalYearStartMonth",
  account_plan_id               AS "accountPlanId",
  row_version                   AS "rowVersion",
  slug,
  logo_url                      AS "logoUrl",
  cover_url                     AS "coverUrl",
  website_url                   AS "websiteUrl",
  contact_email                 AS "contactEmail",
  contact_phone                 AS "contactPhone",
  short_description             AS "shortDescription",
  long_description              AS "longDescription",
  login_hero_text               AS "loginHeroText",
  login_background_url          AS "loginBackgroundUrl",
  theme,
  is_marketplace_public         AS "isMarketplacePublic",
  is_featured                   AS "isFeatured",
  sort_order                    AS "sortOrder",
  marketplace_published_at      AS "marketplacePublishedAt"
`;

/** Whitelist des colonnes éditables via `updateBranding`. */
const BRANDING_COLUMNS = {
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
} as const;

@Injectable()
export class OrganizationsRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE (RLS normale)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche une organisation par ID. La RLS ne retourne que les orgs dont
   * l'utilisateur est membre (`ctx.organizationIds`), ou les orgs publiques
   * marketplace (policy `organizations_public_read`, 0024).
   *
   * @param ctx Contexte tenant
   * @param id  UUID de l'organisation
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<OrganizationsRow | null> {
    return this.queryOne<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM organizations WHERE id = $1`,
      [id],
    );
  }

  /**
   * Cherche une organisation par slug. Endpoint PUBLIC (marketplace) —
   * la policy `organizations_public_read` (0024) autorise la lecture
   * si `is_marketplace_public = true`, sinon `null`.
   *
   * @param ctx  Contexte tenant (généralement `{ userId: null }`)
   * @param slug Slug URL-safe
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
   * Cherche une organisation par ID **en contournant la RLS** — destiné aux
   * endpoints PUBLICS (invitation preview, accept) qui doivent lire les
   * métadonnées minimales d'une organisation non publique.
   *
   * Bypass via `queryOneAsSystem` (transaction dédiée, `row_security = off`,
   * pool admin). Aucune policy 0025 nécessaire.
   *
   * @param _ctx Ignoré (bypass RLS) — conservé pour cohérence
   * @param id   UUID de l'organisation
   */
  async findByIdSystem(
    _ctx: TenantContext,
    id: string,
  ): Promise<OrganizationsRow | null> {
    return this.queryOneAsSystem<OrganizationsRow>(
      `SELECT ${SELECT_COLUMNS} FROM organizations WHERE id = $1`,
      [id],
    );
  }

  /**
   * Liste paginée (RLS normale — self/org-scoped).
   */
  async list(ctx: TenantContext, limit = 50): Promise<OrganizationsRow[]> {
    return this.query<OrganizationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM organizations
        WHERE closed_at IS NULL
        ORDER BY created_at DESC, id DESC
        LIMIT $1`,
      [Math.min(Math.max(limit, 1), 200)],
    );
  }

  /**
   * Retourne les organisations dont l'utilisateur est **staff** (RLS
   * normale) — l'agrégat staff + client/fournisseur se fait côté
   * `MyOrganizationsRepository` (UNION ALL avec `business_parties`).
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
      `SELECT o.*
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
   * Crée une organisation (utilisé par `CreateOrganizationUseCase` et par
   * `RegisterUseCase` pour l'org personnelle d'un contribuable individuel).
   *
   * L'appelant doit fournir `ctx.userId` = `createdBy` (RLS EXIGE que
   * l'utilisateur soit connu pour l'INSERT).
   */
  async create(
    ctx: TenantContext,
    input: {
      kind: 'individual' | 'legal_entity';
      legalName: string;
      tradeName: string | null;
      sector: string | null;
      countryCode: string;
      region: string | null;
      city: string | null;
      address: string | null;
      baseCurrency: string;
      createdBy: string;
    },
  ): Promise<OrganizationsRow> {
    const row = await this.queryOne<OrganizationsRow>(
      ctx,
      `INSERT INTO organizations
         (kind, legal_name, trade_name, sector, country_code, region, city,
          address, base_currency, created_by)
       VALUES ($1::organization_kind, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.kind,
        input.legalName,
        input.tradeName,
        input.sector,
        input.countryCode,
        input.region,
        input.city,
        input.address,
        input.baseCurrency,
        input.createdBy,
      ],
    );
    if (!row) {
      throw new Error('organizations: INSERT sans RETURNING');
    }
    return row;
  }

  /**
   * Met à jour les colonnes de branding (whitelist stricte).
   *
   * ⚠️ Ne touche PAS à `kind`, `legalName`, `countryCode`, `createdBy`,
   *    `rowVersion`, etc. — utiliser `update` pour les autres colonnes
   *    (TODO si besoin).
   *
   * **Slug unique** : si `slug` est fourni et déjà pris → SQLSTATE 23505 →
   * `pgErrorToHttp` mappe en 409 Conflict (comportement attendu).
   *
   * @returns La row mise à jour, ou `null` si introuvable/closed.
   */
  async updateBranding(
    ctx: TenantContext,
    id: string,
    patch: {
      slug?: string;
      logoUrl?: string | null;
      coverUrl?: string | null;
      websiteUrl?: string | null;
      contactEmail?: string | null;
      contactPhone?: string | null;
      shortDescription?: string | null;
      longDescription?: string | null;
      loginHeroText?: string | null;
      loginBackgroundUrl?: string | null;
      theme?: Record<string, unknown> | null;
    },
  ): Promise<OrganizationsRow | null> {
    const setClauses: string[] = [];
    const params: unknown[] = [];
    const add = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    for (const [key, column] of Object.entries(BRANDING_COLUMNS)) {
      const value = (patch as Record<string, unknown>)[key];
      if (value !== undefined) {
        setClauses.push(`${column} = ${add(value)}`);
      }
    }

    if (setClauses.length === 0) {
      return this.findById(ctx, id);
    }

    const idParam = add(id);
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
   * Bascule la publication marketplace (`is_marketplace_public`) et
   * `is_featured`/`sort_order`. Le trigger `organizations_marketplace_publish`
   * (0024) met à jour `marketplace_published_at` automatiquement.
   *
   * @returns La row mise à jour, ou `null` si introuvable/closed.
   */
  async setMarketplacePublished(
    ctx: TenantContext,
    id: string,
    patch: { publish: boolean; isFeatured?: boolean; sortOrder?: number },
  ): Promise<OrganizationsRow | null> {
    const params: unknown[] = [patch.publish];
    const sets = ['is_marketplace_public = $1', 'updated_at = now()'];

    if (patch.isFeatured !== undefined) {
      params.push(patch.isFeatured);
      sets.push(`is_featured = $${params.length}`);
    }
    if (patch.sortOrder !== undefined) {
      params.push(patch.sortOrder);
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
}
