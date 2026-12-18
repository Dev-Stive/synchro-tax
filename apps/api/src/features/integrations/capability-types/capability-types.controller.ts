/**
 * Rôle : endpoints de lecture administrateur du catalogue des types de
 * capacité d'intégration.
 *
 * Routes :
 * - `GET /v1/integrations/capability-types` : recherche paginée;
 * - `GET /v1/integrations/capability-types/:code` : détail par clé primaire.
 *
 * Le chemin ne contient pas `platform`; l'accès reste réservé côté serveur
 * aux utilisateurs ayant un rôle plateforme actif et
 * `platform.manage_integrations`. Aucun contrôleur organisationnel n'est
 * défini, car la table est un référentiel global et non une ressource tenant.
 * Les écritures ne sont pas exposées : les migrations retirent explicitement
 * INSERT, UPDATE et DELETE au rôle applicatif.
 *
 * Dépend de `CapabilityTypesService`, `PlatformRoleGuard`,
 * `RequirePermission` et `ZodValidationPipe`.
 * Ressources DB touchées indirectement : `integration_capability_types`.
 * Migrations d'origine : `0015_integration_routing`,
 * `0021_rls_supabase_hardening`.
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
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions.js';
import {
  CAPABILITY_CODE_REGEX,
  CapabilityCodeSchema,
  CapabilityTypeResponse,
  ListCapabilityTypesQueryDto,
  ListCapabilityTypesQuerySchema,
  ListCapabilityTypesResponseDto,
  type ListCapabilityTypesQuery,
} from './capability-types.dto';
import { CapabilityTypesService } from './capability-types.service';

/** Routes HTTP du catalogue global, accessible uniquement à la plateforme. */
@ApiTags('integrations/capability-types')
@ApiCookieAuth('sessionCookie')
@Controller('integrations/capability-types')
@UseGuards(PlatformRoleGuard)
export class CapabilityTypesController {
  /**
   * @param service Service applicatif de lecture du référentiel.
   */
  constructor(private readonly service: CapabilityTypesService) {}

  /**
   * Recherche les types de capacité avec pagination par code.
   *
   * @param ctx Contexte authentifié de l'administrateur plateforme.
   * @param query Filtres et curseur validés à partir des paramètres HTTP.
   * @returns Page de types et code de continuation éventuel.
   */
  @Get()
  @RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
  @ApiOperation({
    summary: 'Lister les types de capacité',
    description:
      'Recherche le référentiel global, filtrable par catégorie et par texte. ' +
      'La pagination keyset suit `code ASC`; transmettre `nextCursor` comme ' +
      '`cursor` pour obtenir la page suivante.',
  })
  @ApiQuery({ type: ListCapabilityTypesQueryDto })
  @ApiResponse({ status: 200, type: ListCapabilityTypesResponseDto })
  @ApiResponse({ status: 400, description: 'Filtre ou curseur invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Un rôle plateforme actif et platform.manage_integrations sont requis.',
  })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListCapabilityTypesQuerySchema))
    query: ListCapabilityTypesQuery,
  ): Promise<ListCapabilityTypesResponseDto> {
    return this.service.list(ctx, query);
  }

  /**
   * Consulte un type par son code stable.
   *
   * @param ctx Contexte authentifié de l'administrateur plateforme.
   * @param code Clé primaire textuelle du référentiel.
   * @returns Type de capacité demandé.
   * @throws NotFoundException si aucun code ne correspond.
   */
  @Get(':code')
  @RequirePermission(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE)
  @ApiOperation({
    summary: 'Consulter un type de capacité',
    description:
      'Retourne la définition du type identifié par son code, par exemple ' +
      '`payment.collect`.',
  })
  @ApiParam({
    name: 'code',
    description: 'Code stable au format domaine.action.',
    schema: { type: 'string', pattern: CAPABILITY_CODE_REGEX.source },
    example: 'payment.collect',
  })
  @ApiResponse({ status: 200, type: CapabilityTypeResponse })
  @ApiResponse({ status: 400, description: 'Code de capacité invalide.' })
  @ApiResponse({ status: 401, description: 'Session absente ou expirée.' })
  @ApiResponse({
    status: 403,
    description:
      'Un rôle plateforme actif et platform.manage_integrations sont requis.',
  })
  @ApiResponse({ status: 404, description: 'Type de capacité introuvable.' })
  async findByCode(
    @CurrentContext() ctx: RequestContext,
    @Param('code', new ZodValidationPipe(CapabilityCodeSchema)) code: string,
  ): Promise<CapabilityTypeResponse> {
    return this.service.findByCode(ctx, code);
  }
}
