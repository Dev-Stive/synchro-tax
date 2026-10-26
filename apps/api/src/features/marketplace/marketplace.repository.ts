/**
 * Rôle : Dépôt SQL de la marketplace. N'accède QU'À `v_public_organizations`
 * (projection restreinte — 0024). Aucune jointure sur `organizations` brut
 * pour éviter les fuites (`address`, `legal_name` pour kind=individual).
 *
 * ⚠️ Cette table est exposée SANS authentification. Toute requête doit être
 *    filtrée par `is_marketplace_public = TRUE` — la vue le fait déjà.
 *
 * Dépend de : SqlRepository, TenantContextRunner
 * Ressources DB touchées : v_public_organizations (SELECT uniquement)
 * Migration d'origine : 0024
 */

import { Injectable } from '@nestjs/common';
import { SqlRepository } from '../../database/sql-repository';
import { TenantContextRunner } from '../../database/tenant-context';
import type { TenantContext } from '../../database/tenant-context';

/** Row brute d'une organisation publiée (mappée depuis la vue). */
export interface PublicOrganizationRow {
  id: string;
  slug: string;
  displayName: string;
  logoUrl: string | null;
  coverUrl: string | null;
  websiteUrl: string | null;
  shortDescription: string | null;
  longDescription: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  countryCode: string;
  region: string | null;
  city: string | null;
  theme: Record<string, unknown> | null;
  loginHeroText: string | null;
  loginBackgroundUrl: string | null;
  isFeatured: boolean;
  sortOrder: number;
  marketplacePublishedAt: Date;
}

const SELECT_COLUMNS = `
  id,
  slug,
  display_name            AS "displayName",
  logo_url                AS "logoUrl",
  cover_url               AS "coverUrl",
  website_url             AS "websiteUrl",
  short_description       AS "shortDescription",
  long_description        AS "longDescription",
  contact_email           AS "contactEmail",
  contact_phone           AS "contactPhone",
  country_code            AS "countryCode",
  region,
  city,
  theme,
  login_hero_text         AS "loginHeroText",
  login_background_url    AS "loginBackgroundUrl",
  is_featured             AS "isFeatured",
  sort_order              AS "sortOrder",
  marketplace_published_at AS "marketplacePublishedAt"
`;

@Injectable()
export class MarketplaceRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Liste paginée des organisations publiées.
   *
   * Tri : `sort_order ASC, is_featured DESC, id ASC` — stable, cursor-safe.
   * Le curseur est l'`id` de la dernière ligne vue (UUID v4, suffisant pour
   * une liste statique triée sur `sort_order`).
   *
   * @param ctx    Contexte tenant (peut être anonyme : `{ userId: null }`)
   * @param filter `{ countryCode?, featured?, search?, cursor?, limit }`
   */
  async listPublic(
    ctx: TenantContext,
    filter: {
      countryCode?: string;
      featured: boolean;
      search?: string;
      cursor?: string;
      limit: number;
    },
  ): Promise<PublicOrganizationRow[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    const add = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };

    if (filter.countryCode)
      where.push(`country_code = ${add(filter.countryCode)}`);
    if (filter.featured) where.push('is_featured = TRUE');
    if (filter.search) {
      const p = add(`%${filter.search.toLowerCase()}%`);
      where.push(
        `(lower(display_name) LIKE ${p} OR lower(coalesce(short_description, '')) LIKE ${p})`,
      );
    }
    if (filter.cursor) where.push(`id > ${add(filter.cursor)}`);

    const limit = add(filter.limit);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    return this.query<PublicOrganizationRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM v_public_organizations
         ${whereSql}
         ORDER BY sort_order ASC, is_featured DESC, id ASC
         LIMIT ${limit}`,
      params,
    );
  }

  /**
   * Récupère une organisation publiée par slug.
   *
   * @param ctx  Contexte tenant (anonyme)
   * @param slug Slug URL-safe (unique — index `organizations_slug_key`)
   * @returns La row, ou `null` si le slug n'existe pas ou n'est pas public
   */
  async findBySlug(
    ctx: TenantContext,
    slug: string,
  ): Promise<PublicOrganizationRow | null> {
    return this.queryOne<PublicOrganizationRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM v_public_organizations WHERE slug = $1`,
      [slug],
    );
  }
}
