/**
 * Administration plateforme des associations entre types de produits et
 * définitions d'attributs.
 */

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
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
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe';
import {
  ListProductTypeAttributeLinksResponseDto,
  ProductTypeAttributeLinkResponse,
  SetProductTypeAttributeLinkRequest,
  SetProductTypeAttributeLinkSchema,
  type SetProductTypeAttributeLinkDto,
} from './attributes.dto';
import { AttributesService } from './attributes.service';

@ApiTags('platform/marketplace/product-type-attribute-links')
@ApiCookieAuth('sessionCookie')
@UseGuards(PlatformRoleGuard)
@Controller('platform/marketplace/product-types/:code/attribute-definitions')
export class PlatformProductTypeAttributeLinksController {
  constructor(private readonly attributes: AttributesService) {}

  @Get()
  @RequirePermission('platform.manage_marketplace')
  @ApiOperation({
    summary: 'Lister les définitions associées à un type de produit',
  })
  @ApiParam({ name: 'code', description: 'Code du type de produit' })
  @ApiResponse({ status: 200, type: ListProductTypeAttributeLinksResponseDto })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Param('code') productTypeCode: string,
  ): Promise<ListProductTypeAttributeLinksResponseDto> {
    return this.attributes.listProductTypeAttributeLinks(ctx, productTypeCode);
  }

  @Put(':definitionId')
  @RequirePermission('platform.manage_marketplace')
  @ApiOperation({
    summary: 'Associer ou configurer une définition pour un type produit',
    description:
      'La définition doit être active et appartenir au même scope produit.',
  })
  @ApiParam({ name: 'code', description: 'Code du type de produit' })
  @ApiParam({ name: 'definitionId', format: 'uuid' })
  @ApiBody({ type: SetProductTypeAttributeLinkRequest })
  @ApiResponse({ status: 200, type: ProductTypeAttributeLinkResponse })
  @ApiResponse({ status: 404, description: 'Type ou définition introuvable' })
  @ApiResponse({ status: 409, description: 'Définition désactivée' })
  async set(
    @CurrentContext() ctx: RequestContext,
    @Param('code') productTypeCode: string,
    @Param('definitionId', ParseUUIDPipe) definitionId: string,
    @Body(new ZodValidationPipe(SetProductTypeAttributeLinkSchema))
    body: SetProductTypeAttributeLinkDto,
  ): Promise<ProductTypeAttributeLinkResponse> {
    return this.attributes.setProductTypeAttributeLink(
      ctx,
      productTypeCode,
      definitionId,
      body,
    );
  }

  @Delete(':definitionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission('platform.manage_marketplace')
  @ApiOperation({
    summary: 'Détacher une définition d’un type de produit',
    description:
      'Les valeurs déjà enregistrées sur les articles ne sont pas supprimées.',
  })
  @ApiParam({ name: 'code', description: 'Code du type de produit' })
  @ApiParam({ name: 'definitionId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Association supprimée' })
  @ApiResponse({ status: 404, description: 'Association introuvable' })
  async remove(
    @CurrentContext() ctx: RequestContext,
    @Param('code') productTypeCode: string,
    @Param('definitionId', ParseUUIDPipe) definitionId: string,
  ): Promise<void> {
    return this.attributes.deleteProductTypeAttributeLink(
      ctx,
      productTypeCode,
      definitionId,
    );
  }
}
