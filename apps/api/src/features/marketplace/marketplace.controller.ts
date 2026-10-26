/**
 * Rôle : Façade publique de la marketplace. Aucune authentification.
 *
 *   GET /v1/marketplace/organizations            → liste paginée
 *   GET /v1/marketplace/organizations/:slug      → détail par slug
 *   GET /v1/marketplace/org-by-slug/:slug/lookup → lookup minimal (id + name)
 *                                                  utilisé par le proxy Next.js
 *
 * ⚠️ `@Public()` obligatoire sur chaque route. Rate-limit recommandé
 *    (brancher sur TokenBucketService en Phase 6).
 *
 * Dépend de : MarketplaceService
 * Migration d'origine : 0024
 */

import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import type { TenantContext } from '../../database/tenant-context';
import {
  ListMarketplaceQuerySchema,
  ListMarketplaceResponseDto,
  PublicOrganizationDto,
  type ListMarketplaceQuery,
} from './marketplace.dto';
import { MarketplaceService } from './marketplace.service';

const ANON_CTX: TenantContext = { userId: null, organizationIds: [] };

@ApiTags('marketplace')
@Controller('v1/marketplace')
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  @Public()
  @Get('organizations')
  @ApiOperation({
    summary: 'Lister les organisations publiées',
    description:
      'Retourne les organisations dont `is_marketplace_public = TRUE`. ' +
      'Pagination par curseur (`nextCursor`).',
  })
  @ApiQuery({ name: 'countryCode', required: false, example: 'CM' })
  @ApiQuery({ name: 'featured', required: false, example: 'true' })
  @ApiQuery({ name: 'search', required: false, example: 'acme' })
  @ApiQuery({ name: 'cursor', required: false, format: 'uuid' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiResponse({ status: 200, type: ListMarketplaceResponseDto })
  async list(
    @Query(new ZodValidationPipe(ListMarketplaceQuerySchema))
    query: ListMarketplaceQuery,
  ): Promise<ListMarketplaceResponseDto> {
    return this.marketplace.list(ANON_CTX, query);
  }

  @Public()
  @Get('organizations/:slug')
  @ApiOperation({ summary: 'Détail d’une organisation publiée' })
  @ApiParam({ name: 'slug', example: 'acme-cm' })
  @ApiResponse({ status: 200, type: PublicOrganizationDto })
  @ApiResponse({ status: 404, description: 'Slug inconnu ou non publié' })
  async findBySlug(
    @Param('slug') slug: string,
  ): Promise<PublicOrganizationDto> {
    return this.marketplace.findBySlug(ANON_CTX, slug);
  }

  @Public()
  @Get('org-by-slug/:slug/lookup')
  @ApiOperation({
    summary: 'Lookup minimal par slug (proxy Next.js)',
    description:
      'Retourne `{ id, slug, displayName }` si le slug existe et est public. ' +
      'Endpoint ultra-léger destiné au proxy Next.js qui vérifie l’existence ' +
      'de l’organisation sur les sous-domaines `<slug>.guc.cm`.',
  })
  @ApiParam({ name: 'slug' })
  @ApiResponse({ status: 200 })
  @ApiResponse({ status: 404 })
  async lookup(
    @Param('slug') slug: string,
  ): Promise<{ id: string; slug: string; displayName: string }> {
    const org = await this.marketplace.findBySlug(ANON_CTX, slug);
    return { id: org.id, slug: org.slug, displayName: org.displayName };
  }
}
