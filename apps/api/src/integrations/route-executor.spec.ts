/**
 * Vérifie le scope des routes épinglées et l’absence de rejeu des collectes.
 */
import { describe, expect, it, vi } from 'vitest';

import type { TenantContextRunner } from '../database/tenant-context.js';
import type { ExchangesService } from '../features/integrations/exchanges/exchanges.service.js';
import type { IntegrationAdapter } from './adapter.js';
import { RouteExecutor, SYSTEM_ORGANIZATION_ID } from './route-executor.js';

const organizationId = 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb';
const connectionId = '80000000-0000-4000-8000-000000000002';

const route = {
  step: 1,
  route_id: '80000000-0000-4000-8000-000000000010',
  capability_id: '80000000-0000-4000-8000-000000000011',
  connection_id: connectionId,
  mode: 'live',
  fallback_kind: null,
  is_probe: false,
  health_state: 'closed',
  route_priority: 1,
  provider_id: '80000000-0000-4000-8000-000000000001',
  provider_code: 'notchpay',
  connection_code: 'notchpay-production',
  environment: 'production',
  base_url: 'https://api.notchpay.co',
  secret_reference: 'vault://80000000-0000-4000-8000-000000000003',
  access_confirmed: true,
  timeout_ms: 100,
  max_retries: 5,
  breaker_threshold: 3,
  breaker_cooldown_seconds: 30,
  capability_code: 'payment.collect',
};

function createExecutor(rows: readonly unknown[] = []) {
  const query = vi.fn(async (sql: string) => ({
    rows: sql.includes('resolve_integration_route') ? rows : [],
  }));
  const runner = {
    run: vi.fn(
      async (
        _context: unknown,
        callback: (queryContext: { query: typeof query }) => Promise<unknown>,
      ) => callback({ query }),
    ),
  } as unknown as TenantContextRunner;
  const exchanges = {
    create: vi.fn().mockResolvedValue('1'),
  } as unknown as ExchangesService;
  const adapter: IntegrationAdapter = {
    providerCode: 'notchpay',
    collect: vi.fn().mockResolvedValue({
      status: 'failed',
      error: { code: 'timeout', message: 'Provider response timed out' },
    }),
    status: vi.fn().mockResolvedValue({ status: 'pending' }),
    verifySignature: vi.fn().mockReturnValue(false),
  };
  return {
    executor: new RouteExecutor(runner, exchanges, [adapter]),
    runner,
    adapter,
    exchanges,
  };
}

describe('RouteExecutor payment safety', () => {
  it('resolves an explicitly pinned connection in platform scope', async () => {
    const { executor, runner } = createExecutor();

    await expect(
      executor.execute({
        capability: 'payment.status',
        organizationId,
        preferredConnectionId: connectionId,
        skipSubscriptionCheck: true,
        payload: { providerReference: 'merchant-reference' },
      }),
    ).resolves.toMatchObject({ outcome: 'failed', reason: 'no_route' });

    expect(runner.run).toHaveBeenNthCalledWith(
      1,
      { userId: null, organizationIds: [SYSTEM_ORGANIZATION_ID] },
      expect.any(Function),
    );
  });

  it('does not retry or fail over after an ambiguous payment collection', async () => {
    const secondRoute = {
      ...route,
      step: 2,
      route_id: '80000000-0000-4000-8000-000000000012',
      connection_id: '80000000-0000-4000-8000-000000000013',
      connection_code: 'second-payment-provider',
    };
    const { executor, adapter, exchanges } = createExecutor([
      route,
      secondRoute,
    ]);

    const result = await executor.execute({
      capability: 'payment.collect',
      organizationId: SYSTEM_ORGANIZATION_ID,
      skipSubscriptionCheck: true,
      payload: { amount: '12500.00', currency: 'XAF' },
      correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
      relatedObject: {
        type: 'integration_subscription_charge',
        id: '934b29dc-316a-4654-83bb-9d499d8196dd',
      },
    });

    expect(result).toMatchObject({
      outcome: 'failed',
      reason: 'all_routes_failed',
    });
    expect(result.attempts).toHaveLength(1);
    expect(adapter.collect).toHaveBeenCalledTimes(1);
    expect(exchanges.create).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId,
        operation: 'payment.collect',
        relatedObject: {
          type: 'integration_subscription_charge',
          id: '934b29dc-316a-4654-83bb-9d499d8196dd',
        },
        correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
      }),
    );
  });
});
