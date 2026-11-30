import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  AccountPlansRepository,
  type AccountPlansRow,
} from '../account-plans/account-plans.repository';

export interface PublishAccountPlanInput {
  id: string;
}

@Injectable()
export class PublishAccountPlanUseCase {
  private readonly logger = new Logger(PublishAccountPlanUseCase.name);

  constructor(
    private readonly repo: AccountPlansRepository,
    private readonly runner: TenantContextRunner,
  ) {}

  async execute(
    ctx: RequestContext,
    input: PublishAccountPlanInput,
  ): Promise<AccountPlansRow> {
    const userId = ctx.userId;
    if (!userId) {
      throw new InternalServerErrorException(
        'PublishAccountPlanUseCase : userId manquant malgré le guard plateforme.',
      );
    }

    const current = await this.repo.findById(ctx, input.id);
    if (!current) throw this.notFound();
    this.assertPublishable(current, userId);

    const published = await this.repo.validate(ctx, input.id, userId);
    if (!published) {
      const latest = await this.repo.findById(ctx, input.id);
      if (!latest) throw this.notFound();
      this.assertPublishable(latest, userId);
      throw this.conflict();
    }

    await this.audit(ctx, published.id);
    return published;
  }

  private assertPublishable(row: AccountPlansRow, userId: string): void {
    if (row.status !== 'draft') throw this.conflict();
    if (row.createdBy === userId) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Validation indépendante requise',
        status: 409,
        detail:
          'La personne qui a créé le plan comptable ne peut pas le valider.',
        code: 'account_plans.creator_cannot_validate',
      });
    }
    if (!row.sourceReference?.trim()) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/validation-failed',
        title: 'Source officielle requise',
        status: 400,
        detail:
          'Ajoutez la référence de la source officielle avant de valider le plan.',
        code: 'account_plans.source_reference_required',
      });
    }
  }

  private async audit(ctx: RequestContext, id: string): Promise<void> {
    try {
      await this.runner.run(
        { userId: ctx.userId, organizationIds: ctx.organizationIds },
        async (q) => {
          await q.query(
            `INSERT INTO audit_events
               (actor_type, actor_user_id, organization_id, action,
                object_type, object_id, outcome, correlation_id, metadata)
             VALUES ('user', $1, NULL, 'ledger.account_plan_validated',
                     'account_plan', $2, 'success', $3, '{}'::jsonb)`,
            [ctx.userId, id, ctx.correlationId],
          );
        },
      );
    } catch (error) {
      this.logger.warn(
        `Audit ledger.account_plan_validated ignoré : ${(error as Error).message}`,
      );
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

  private conflict(): ConflictException {
    return new ConflictException({
      type: 'https://guc.cm/errors/conflict',
      title: 'Transition impossible',
      status: 409,
      detail: 'Seul un brouillon peut être validé.',
      code: 'account_plans.invalid_transition',
    });
  }
}
