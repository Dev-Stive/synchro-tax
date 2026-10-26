/**
 * Rôle : Règles métier de la marketplace. Lecture seule, sans authentification.
 *
 * ⚠️ Aucune logique de permission : la vue `v_public_organizations` filtre
 *    déjà les organisations non publiées. Aucun utilisateur ne peut voir
 *    plus que ce que cette vue expose.
 *
 * Dépend de : MarketplaceRepository
 * Ressources DB touchées : v_public_organizations (SELECT via repo)
 * Migration d'origine : 0024
 */

import { Injectable, NotFoundException } from '@nestjs/common';
import type { TenantContext } from '../../database/tenant-context';
import type {
  ListMarketplaceQuery,
  ListMarketplaceResponseDto,
  PublicOrganizationDto,
} from './marketplace.dto';
import {
  MarketplaceRepository,
  type PublicOrganizationRow,
} from './marketplace.repository';

@Injectable()
export class MarketplaceService {
  constructor(private readonly repo: MarketplaceRepository) {}

  /**
   * Liste paginée. Appelée par la façade `@Public()`.
   *
   * @param ctx    Contexte tenant (généralement `{ userId: null }`)
   * @param query  Filtre validé par Zod
   * @returns Items + curseur `nextCursor` (`null` si plus de pages)
   */
  async list(
    ctx: TenantContext,
    query: ListMarketplaceQuery,
  ): Promise<ListMarketplaceResponseDto> {
    const rows = await this.repo.listPublic(ctx, {
      countryCode: query.countryCode,
      featured: query.featured,
      search: query.search,
      cursor: query.cursor,
      limit: query.limit,
    });
    const items = rows.map((r) => this.toPublicDto(r));
    return {
      items,
      nextCursor: rows.length === query.limit ? rows[rows.length - 1].id : null,
    };
  }

  /**
   * Détail par slug.
   *
   * @throws NotFoundException (404 `marketplace.organization_not_found`)
   */
  async findBySlug(
    ctx: TenantContext,
    slug: string,
  ): Promise<PublicOrganizationDto> {
    const row = await this.repo.findBySlug(ctx, slug);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Organisation introuvable',
        status: 404,
        code: 'marketplace.organization_not_found',
      });
    }
    return this.toPublicDto(row);
  }

  private toPublicDto(row: PublicOrganizationRow): PublicOrganizationDto {
    return {
      ...row,
      marketplacePublishedAt: row.marketplacePublishedAt.toISOString(),
    };
  }
}
