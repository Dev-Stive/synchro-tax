import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  AccountPlanResponse,
  CreateAccountPlanDto,
  ListAccountPlansQuery,
  ListAccountPlansResponseDto,
  UpdateAccountPlanDto,
} from './account-plans.dto';
import {
  AccountPlansRepository,
  type AccountPlansRow,
} from './account-plans.repository';
import { PublishAccountPlanUseCase } from '../use-cases/publish-account-plan.use-case';

@Injectable()
export class AccountPlansService {
  private readonly logger = new Logger(AccountPlansService.name);

  constructor(
    private readonly repo: AccountPlansRepository,
    private readonly publishUseCase: PublishAccountPlanUseCase,
    private readonly runner: TenantContextRunner,
  ) {}

  async findById(
    ctx: RequestContext,
    id: string,
  ): Promise<AccountPlanResponse> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  async list(
    ctx: RequestContext,
    query: ListAccountPlansQuery,
  ): Promise<ListAccountPlansResponseDto> {
    const { rows, nextCursor } = await this.repo.list(ctx, query);
    return { items: rows.map((row) => this.toResponse(row)), nextCursor };
  }

  async create(
    ctx: RequestContext,
    input: CreateAccountPlanDto,
  ): Promise<AccountPlanResponse> {
    const userId = this.requireUserId(ctx);
    const row = await this.repo.create(ctx, userId, input);
    await this.audit(ctx, 'ledger.account_plan_created', row.id, {
      code: row.code,
      version: row.version,
    });
    return this.toResponse(row);
  }

  async update(
    ctx: RequestContext,
    id: string,
    input: UpdateAccountPlanDto,
  ): Promise<AccountPlanResponse> {
    const row = await this.repo.update(ctx, id, input);
    if (!row) {
      const current = await this.repo.findById(ctx, id);
      if (!current) throw this.notFound();
      throw this.draftOnlyConflict();
    }
    await this.audit(ctx, 'ledger.account_plan_updated', row.id, {
      changedFields: Object.keys(input),
    });
    return this.toResponse(row);
  }

  async validate(
    ctx: RequestContext,
    id: string,
  ): Promise<AccountPlanResponse> {
    const row = await this.publishUseCase.execute(ctx, { id });
    return this.toResponse(row);
  }

  async deleteDraft(ctx: RequestContext, id: string): Promise<void> {
    const deleted = await this.repo.deleteDraft(ctx, id);
    if (!deleted) {
      const current = await this.repo.findById(ctx, id);
      if (!current) throw this.notFound();
      throw this.draftOnlyConflict();
    }
    await this.audit(ctx, 'ledger.account_plan_deleted', id, {});
  }

  private requireUserId(ctx: RequestContext): string {
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'AccountPlansService : userId manquant malgré le guard plateforme.',
      );
    }
    return ctx.userId;
  }

  private async audit(
    ctx: RequestContext,
    action: string,
    id: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    try {
      await this.runner.run(
        { userId: ctx.userId, organizationIds: ctx.organizationIds },
        async (q) => {
          await q.query(
            `INSERT INTO audit_events
               (actor_type, actor_user_id, organization_id, action,
                object_type, object_id, outcome, correlation_id, metadata)
             VALUES ('user', $1, NULL, $2, 'account_plan', $3,
                     'success', $4, $5::jsonb)`,
            [
              ctx.userId,
              action,
              id,
              ctx.correlationId,
              JSON.stringify(metadata),
            ],
          );
        },
      );
    } catch (error) {
      this.logger.warn(`Audit ${action} ignoré : ${(error as Error).message}`);
    }
  }

  private notFound(): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Plan comptable introuvable',
      status: 404,
      detail: 'Aucun plan comptable ne correspond à cet identifiant.',
      code: 'account_plans.not_found',
    });
  }

  private draftOnlyConflict(): ConflictException {
    return new ConflictException({
      type: 'https://guc.cm/errors/conflict',
      title: 'Modification impossible',
      status: 409,
      detail:
        'Seuls les plans comptables au statut brouillon sont modifiables.',
      code: 'account_plans.draft_only',
    });
  }

  private toResponse(row: AccountPlansRow): AccountPlanResponse {
    return {
      id: row.id,
      code: row.code,
      version: row.version,
      name: row.name,
      countryCode: row.countryCode,
      status: row.status,
      sourceReference: row.sourceReference,
      validatedBy: row.validatedBy,
      validatedAt: row.validatedAt?.toISOString() ?? null,
      createdBy: row.createdBy,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
