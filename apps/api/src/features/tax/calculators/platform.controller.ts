/**
 * Contrôleur plateforme en lecture seule du registre de calculateurs fiscaux.
 *
 * Le registre technique est alimenté par les migrations; les paramètres
 * variables restent éditables sur chaque règle dans un jeu en brouillon.
 * Toutes les routes exigent `platform.validate_rules`.
 */
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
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
import { TAX_ROUTE_PERMISSIONS } from '../tax.permissions';
import {
  ListTaxCalculatorsQueryDto,
  ListTaxCalculatorsQuerySchema,
  ListTaxCalculatorsResponse,
  TaxCalculatorCatalogResponse,
  TaxCalculatorCodeSchema,
  type ListTaxCalculatorsQuery,
} from './calculators.dto';
import { TaxCalculatorsService } from './calculators.service';

/** Routes de consultation du registre technique de calculateurs. */
@ApiTags('platform/tax/calculators')
@ApiCookieAuth('sessionCookie')
@Controller('platform/tax/calculators')
@UseGuards(PlatformRoleGuard)
export class PlatformTaxCalculatorsController {
  /** @param service Service applicatif de lecture du registre. */
  constructor(private readonly service: TaxCalculatorsService) {}

  /**
   * Liste les calculateurs et leur nombre de règles associées.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param query Filtres optionnels de code, nom, description ou type.
   * @returns Page du catalogue filtré et curseur de continuation éventuel.
   */
  @Get()
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @ApiOperation({
    summary: 'Lister les calculateurs fiscaux',
    description:
      'Consulte le registre technique non modifiable avec recherche, filtres et pagination par curseur.',
  })
  @ApiQuery({ type: ListTaxCalculatorsQueryDto })
  @ApiResponse({ status: 200, type: ListTaxCalculatorsResponse })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({ status: 403, description: 'Permission plateforme requise.' })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListTaxCalculatorsQuerySchema))
    query: ListTaxCalculatorsQuery,
  ): Promise<ListTaxCalculatorsResponse> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte un calculateur par son code technique stable.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param code Code validé du calculateur.
   * @returns Métadonnées de référence et nombre de règles associées.
   */
  @Get(':code')
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @ApiOperation({ summary: 'Consulter un calculateur fiscal' })
  @ApiParam({
    name: 'code',
    description: 'Code technique stable du calculateur.',
  })
  @ApiResponse({ status: 200, type: TaxCalculatorCatalogResponse })
  @ApiResponse({ status: 400, description: 'Code de calculateur invalide.' })
  @ApiResponse({ status: 404, description: 'Calculateur introuvable.' })
  async findByCode(
    @CurrentContext() ctx: RequestContext,
    @Param('code', new ZodValidationPipe(TaxCalculatorCodeSchema)) code: string,
  ): Promise<TaxCalculatorCatalogResponse> {
    return this.service.findByCode(ctx, code);
  }
}
