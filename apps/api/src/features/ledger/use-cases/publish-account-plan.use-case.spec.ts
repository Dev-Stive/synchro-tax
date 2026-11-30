import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { AccountPlansRow } from '../account-plans/account-plans.repository';
import { PublishAccountPlanUseCase } from './publish-account-plan.use-case';

const CREATOR_ID = '11111111-1111-4111-8111-111111111111';
const VALIDATOR_ID = '22222222-2222-4222-8222-222222222222';
const PLAN_ID = '33333333-3333-4333-8333-333333333333';

function makeContext(userId = VALIDATOR_ID): RequestContext {
  return {
    userId,
    organizationIds: [],
    organizationId: null,
    permissions: new Set(),
    user: null,
    sessionId: null,
    membershipId: null,
    correlationId: '44444444-4444-4444-8444-444444444444',
    rateLimitPolicy: null,
  };
}

function makePlan(overrides: Partial<AccountPlansRow> = {}): AccountPlansRow {
  return {
    id: PLAN_ID,
    code: 'ohada',
    version: '2017',
    name: 'Système comptable OHADA',
    countryCode: 'CM',
    status: 'draft',
    sourceReference: 'Acte uniforme OHADA',
    validatedBy: null,
    validatedAt: null,
    createdBy: CREATOR_ID,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('PublishAccountPlanUseCase', () => {
  let repo: {
    findById: ReturnType<typeof vi.fn>;
    validate: ReturnType<typeof vi.fn>;
  };
  let runner: { run: ReturnType<typeof vi.fn> };
  let auditQuery: ReturnType<typeof vi.fn>;
  let useCase: PublishAccountPlanUseCase;

  beforeEach(() => {
    repo = { findById: vi.fn(), validate: vi.fn() };
    auditQuery = vi.fn().mockResolvedValue({ rows: [] });
    runner = {
      run: vi.fn(async (_ctx, callback) => callback({ query: auditQuery })),
    };
    useCase = new PublishAccountPlanUseCase(repo as never, runner as never);
  });

  it('refuse la validation par la personne qui a créé le plan', async () => {
    repo.findById.mockResolvedValue(makePlan());

    await expect(
      useCase.execute(makeContext(CREATOR_ID), { id: PLAN_ID }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'account_plans.creator_cannot_validate',
      }),
    });

    expect(repo.validate).not.toHaveBeenCalled();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('exige une source officielle avant validation', async () => {
    repo.findById.mockResolvedValue(makePlan({ sourceReference: null }));

    await expect(
      useCase.execute(makeContext(), { id: PLAN_ID }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'account_plans.source_reference_required',
      }),
    });

    expect(repo.validate).not.toHaveBeenCalled();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('valide le plan avec un autre utilisateur et trace l’action', async () => {
    const draft = makePlan();
    const validated = makePlan({
      status: 'validated',
      validatedBy: VALIDATOR_ID,
      validatedAt: new Date('2026-02-01T12:00:00.000Z'),
    });
    repo.findById.mockResolvedValue(draft);
    repo.validate.mockResolvedValue(validated);

    await expect(
      useCase.execute(makeContext(), { id: PLAN_ID }),
    ).resolves.toEqual(validated);

    expect(repo.validate).toHaveBeenCalledWith(
      expect.objectContaining({ userId: VALIDATOR_ID }),
      PLAN_ID,
      VALIDATOR_ID,
    );
    expect(runner.run).toHaveBeenCalledOnce();
    expect(auditQuery).toHaveBeenCalledWith(
      expect.stringContaining('ledger.account_plan_validated'),
      [VALIDATOR_ID, PLAN_ID, expect.any(String)],
    );
  });
});
