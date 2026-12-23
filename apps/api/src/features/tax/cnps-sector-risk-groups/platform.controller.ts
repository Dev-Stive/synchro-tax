/**
 * Routes plateforme de gestion du référentiel sectoriel CNPS camerounais.
 *
 * Toutes les opérations exigent un rôle plateforme actif, la permission
 * `platform.validate_rules` et un scope fiscal actif fixé sur le Cameroun.
 * La RLS applique indépendamment la même portée sur chaque requête SQL.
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
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiHeader,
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
import { TAX_ROUTE_PERMISSIONS } from '../tax.permissions';
import {
  CreateCnpsSectorRiskGroupRequest,
  CreateCnpsSectorRiskGroupSchema,
  CnpsSectorRiskGroupResponse,
  ListCnpsSectorRiskGroupsResponse,
  UpdateCnpsSectorRiskGroupRequest,
  UpdateCnpsSectorRiskGroupSchema,
  type CreateCnpsSectorRiskGroupDto,
  type UpdateCnpsSectorRiskGroupDto,
} from './cnps-sector-risk-groups.dto';
import { CnpsSectorRiskGroupsService } from './cnps-sector-risk-groups.service';

/** Endpoints CRUD du catalogue de secteurs et taux CNPS du Cameroun. */
@ApiTags('platform/tax/cnps-sector-risk-groups')
@ApiCookieAuth('sessionCookie')
@Controller('platform/tax/cnps-sector-risk-groups')
@UseGuards(PlatformRoleGuard)
export class PlatformCnpsSectorRiskGroupsController {
  /** @param service Service applicatif du référentiel CNPS. */
  constructor(private readonly service: CnpsSectorRiskGroupsService) {}

  /**
   * Liste les secteurs du Cameroun dans le scope fiscal actif.
   *
   * @param ctx Contexte authentifié et scoped.
   * @returns Tous les secteurs CNPS accessibles dans le scope.
   */
  @Get()
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @ApiOperation({
    summary: 'Lister les secteurs et groupes de risque CNPS',
    description:
      'Retourne les secteurs CNPS du Cameroun uniquement lorsque le scope fiscal actif est CM.',
  })
  @ApiResponse({ status: 200, type: ListCnpsSectorRiskGroupsResponse })
  @ApiResponse({
    status: 400,
    description: 'Le scope fiscal actif doit être CM.',
  })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle ou permission plateforme requis.',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
  ): Promise<ListCnpsSectorRiskGroupsResponse> {
    return this.service.list(ctx);
  }

  /**
   * Ajoute un secteur et son taux accident du travail au barème CNPS.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param body Code stable, libellé, groupe de risque et taux AT.
   * @returns Le secteur nouvellement créé.
   */
  @Post()
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @ApiOperation({
    summary: 'Créer un secteur CNPS',
    description:
      'Ajoute un secteur au Cameroun actif. Le code secteur est stable après création.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Clé requise pour les mutations.',
  })
  @ApiBody({ type: CreateCnpsSectorRiskGroupRequest })
  @ApiResponse({ status: 201, type: CnpsSectorRiskGroupResponse })
  @ApiResponse({ status: 400, description: 'Scope CM ou corps invalide.' })
  @ApiResponse({
    status: 403,
    description: 'Rôle ou permission plateforme requis.',
  })
  @ApiResponse({
    status: 409,
    description: 'Ce code existe déjà pour le Cameroun.',
  })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateCnpsSectorRiskGroupSchema))
    body: CreateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupResponse> {
    return this.service.create(ctx, body);
  }

  /**
   * Met à jour les champs modifiables sans changer le code de secteur.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param id UUID validé du secteur.
   * @param body Champs fournis pour la mise à jour partielle.
   * @returns La représentation actualisée.
   */
  @Patch(':id')
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @ApiOperation({
    summary: 'Modifier un secteur CNPS',
    description:
      'Met à jour le libellé, le groupe de risque et/ou le taux AT dans le scope CM actif.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Identifiant du secteur CNPS.',
  })
  @ApiBody({ type: UpdateCnpsSectorRiskGroupRequest })
  @ApiResponse({ status: 200, type: CnpsSectorRiskGroupResponse })
  @ApiResponse({
    status: 400,
    description: 'Scope CM, identifiant ou corps invalide.',
  })
  @ApiResponse({
    status: 403,
    description: 'Rôle ou permission plateforme requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Secteur introuvable dans le scope actif.',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateCnpsSectorRiskGroupSchema))
    body: UpdateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupResponse> {
    return this.service.update(ctx, id, body);
  }

  /**
   * Supprime un secteur de la portée camerounaise active.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param id UUID validé du secteur.
   */
  @Delete(':id')
  @RequirePermission(TAX_ROUTE_PERMISSIONS.PLATFORM_VALIDATE_RULES)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un secteur CNPS' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Identifiant du secteur CNPS.',
  })
  @ApiResponse({ status: 204, description: 'Secteur supprimé.' })
  @ApiResponse({
    status: 400,
    description: 'Scope CM ou identifiant invalide.',
  })
  @ApiResponse({
    status: 403,
    description: 'Rôle ou permission plateforme requis.',
  })
  @ApiResponse({
    status: 404,
    description: 'Secteur introuvable dans le scope actif.',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.service.delete(ctx, id);
  }
}
