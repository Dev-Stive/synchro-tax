/**
 * Rôle : Endpoint self-service `GET /v1/me/organizations`.
 *
 * Alimente le sélecteur d'organisation. Chaque item porte `kind`
 * (`staff` | `customer` | `supplier`) pour router côté frontend.
 *
 * Dépend de : MyOrganizationsService
 * Migration d'origine : 0024
 */

import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentContext,
  type RequestContext,
} from '../../../common/decorators/current-context.decorator';
import { ListMyOrganizationsResponseDto } from './my-organizations.dto';
import { MyOrganizationsService } from './my-organizations.service';

@ApiTags('me/organizations')
@ApiCookieAuth('sessionCookie')
@Controller('v1/me/organizations')
export class MyOrganizationsController {
  constructor(private readonly svc: MyOrganizationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Mes organisations',
    description:
      'Retourne les organisations où le compte est staff (backoffice) et ' +
      'celles où il est client/fournisseur (portail).',
  })
  @ApiResponse({ status: 200, type: ListMyOrganizationsResponseDto })
  @ApiResponse({ status: 401 })
  async list(
    @CurrentContext() ctx: RequestContext,
  ): Promise<ListMyOrganizationsResponseDto> {
    return this.svc.list(ctx);
  }
}
