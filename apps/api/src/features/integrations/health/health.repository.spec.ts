/**
 * Tests du contrat SQL du dépôt de santé d’intégration en lecture seule.
 *
 * Un runner tenant contrôlé capture le SQL et ses paramètres; les tests
 * exercent le dépôt sans dépendre d’une base PostgreSQL active.
 */
import { BadRequestException } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import { ListIntegrationHealthQuerySchema } from './health.dto';
import {
  IntegrationHealthRepository,
  type IntegrationHealthRecord,
} from './health.repository';

/** Contexte plateforme authentifié transmis aux opérations du dépôt. */
const context: TenantContext = { userId: 'user-id', organizationIds: [] };

/** Projection représentative renvoyée par le dépôt. */
const health: IntegrationHealthRecord = {
  capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  capabilityCode: 'payment.collect',
  state: 'open',
  consecutiveFailures: 5,
  lastSuccessAt: null,
  lastFailureAt: '2026-10-12T10:14:00.000Z',
  lastErrorCode: 'provider_timeout',
  openedAt: '2026-10-12T10:14:00.000Z',
  nextProbeAt: '2026-10-12T10:15:00.000Z',
  updatedAt: '2026-10-12T10:14:00.000Z',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  capabilityMode: 'live',
  capabilityEnabled: true,
};

/** Construit un dépôt dont chaque test contrôle les résultats SQL. */
function createRepository(initialRows: IntegrationHealthRecord[] = []) {
  let rows: unknown[] = initialRows;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => ({
    rows,
    rowCount: rows.length,
  }));
  const runner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;
  return {
    repository: new IntegrationHealthRepository(runner),
    query,
    setRows(nextRows: IntegrationHealthRecord[]) {
      rows = nextRows;
    },
  };
}

describe('IntegrationHealthRepository', () => {
  /** Sélectionne une projection explicite et lie l’UUID du détail comme paramètre. */
  it('queries detail by capability id without selecting raw rows', async () => {
    const harness = createRepository([health]);

    await expect(
      harness.repository.findByCapabilityId(context, health.capabilityId),
    ).resolves.toBe(health);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('FROM integration_health h');
    expect(sql).toContain('JOIN integration_capabilities cap');
    expect(sql).not.toContain('SELECT *');
    expect(sql).not.toContain('secret_reference');
    expect(params).toEqual([health.capabilityId]);
  });

  /** Uses one extra row and capability UUID cursor for deterministic paging. */
  it('uses prepared filters and UUID keyset pagination', async () => {
    const second = {
      ...health,
      capabilityId: '569e5527-99b3-4fea-88a0-368a83d00d80',
    };
    const cursor = Buffer.from(
      JSON.stringify({ id: health.capabilityId }),
      'utf8',
    ).toString('base64url');
    const harness = createRepository([health, second]);
    const query = ListIntegrationHealthQuerySchema.parse({
      state: 'open',
      capabilityCode: 'payment.collect',
      connectionId: health.connectionId,
      providerId: health.providerId,
      cursor,
      limit: '1',
    });

    await expect(harness.repository.list(context, query)).resolves.toEqual({
      rows: [health],
      nextCursor: expect.any(String),
    });
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('h.state = $1::circuit_state');
    expect(sql).toContain('cap.capability_code = $2');
    expect(sql).toContain('conn.id = $3::uuid');
    expect(sql).toContain('conn.provider_id = $4::uuid');
    expect(sql).toContain('h.capability_id > $5::uuid');
    expect(sql).toContain('ORDER BY h.capability_id ASC');
    expect(sql).not.toContain('secret_reference');
    expect(params).toEqual([
      'open',
      'payment.collect',
      health.connectionId,
      health.providerId,
      health.capabilityId,
      2,
    ]);
  });

  /** Rejects malformed cursors before issuing any SQL query. */
  it('rejects malformed cursors without querying', async () => {
    const harness = createRepository();
    const query = ListIntegrationHealthQuerySchema.parse({
      cursor: 'not-a-valid-cursor',
    });

    await expect(
      harness.repository.list(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** N’émet aucun curseur lorsque la page courante est la dernière. */
  it('returns null next cursor when the result fits on one page', async () => {
    const harness = createRepository([health]);
    const query = ListIntegrationHealthQuerySchema.parse({ limit: '1' });

    await expect(harness.repository.list(context, query)).resolves.toEqual({
      rows: [health],
      nextCursor: null,
    });
  });
});
