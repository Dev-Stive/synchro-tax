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
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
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
import {
  AccountPlanResponse,
  CreateAccountPlanRequest,
  CreateAccountPlanSchema,
  ListAccountPlansQueryDto,
  ListAccountPlansQuerySchema,
  ListAccountPlansResponseDto,
  UpdateAccountPlanRequest,
  UpdateAccountPlanSchema,
  type CreateAccountPlanDto,
  type ListAccountPlansQuery,
  type UpdateAccountPlanDto,
} from './account-plans.dto';
import { AccountPlansService } from './account-plans.service';

@ApiTags('ledger/account-plans')
@ApiCookieAuth('sessionCookie')
@Controller('ledger/account-plans')
@UseGuards(PlatformRoleGuard)
export class AccountPlansController {
  constructor(private readonly service: AccountPlansService) {}

  @Get()
  @RequirePermission('platform.read_audit')
  @ApiOperation({ summary: 'Lister les plans comptables de la plateforme' })
  @ApiQuery({ type: ListAccountPlansQueryDto })
  @ApiResponse({ status: 200, type: ListAccountPlansResponseDto })
  async list(
    @CurrentContext() ctx: RequestContext,
    @Query(new ZodValidationPipe(ListAccountPlansQuerySchema))
    query: ListAccountPlansQuery,
  ): Promise<ListAccountPlansResponseDto> {
    return this.service.list(ctx, query);
  }

  @Get(':id')
  @RequirePermission('platform.read_audit')
  @ApiOperation({ summary: 'Consulter un plan comptable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: AccountPlanResponse })
  @ApiResponse({ status: 404, description: 'Plan comptable introuvable' })
  async findById(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AccountPlanResponse> {
    return this.service.findById(ctx, id);
  }

  @Post()
  @RequirePermission('platform.manage_references')
  @ApiOperation({ summary: 'Créer un brouillon de plan comptable' })
  @ApiBody({ type: CreateAccountPlanRequest })
  @ApiResponse({ status: 201, type: AccountPlanResponse })
  @ApiResponse({ status: 409, description: 'Code et version déjà utilisés' })
  async create(
    @CurrentContext() ctx: RequestContext,
    @Body(new ZodValidationPipe(CreateAccountPlanSchema))
    body: CreateAccountPlanDto,
  ): Promise<AccountPlanResponse> {
    return this.service.create(ctx, body);
  }

  @Patch(':id')
  @RequirePermission('platform.manage_references')
  @ApiOperation({
    summary: 'Modifier un brouillon de plan comptable',
    description:
      'Le code et la version sont immuables. Seuls le nom, le pays et la source sont modifiables.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateAccountPlanRequest })
  @ApiResponse({ status: 200, type: AccountPlanResponse })
  @ApiResponse({ status: 404, description: 'Plan comptable introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Seuls les brouillons sont modifiables',
  })
  async update(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateAccountPlanSchema))
    body: UpdateAccountPlanDto,
  ): Promise<AccountPlanResponse> {
    return this.service.update(ctx, id, body);
  }

  @Post(':id/validate')
  @RequirePermission('platform.manage_references')
  @ApiOperation({
    summary: 'Valider un plan comptable',
    description:
      'La validation exige une référence de source et un utilisateur différent du créateur.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: AccountPlanResponse })
  @ApiResponse({ status: 404, description: 'Plan comptable introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Transition invalide ou validation par le créateur',
  })
  async validate(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AccountPlanResponse> {
    return this.service.validate(ctx, id);
  }

  @Delete(':id')
  @RequirePermission('platform.manage_references')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Supprimer un brouillon de plan comptable' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Brouillon supprimé' })
  @ApiResponse({ status: 404, description: 'Plan comptable introuvable' })
  @ApiResponse({
    status: 409,
    description: 'Seuls les brouillons sont supprimables',
  })
  async delete(
    @CurrentContext() ctx: RequestContext,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.service.deleteDraft(ctx, id);
  }
}
