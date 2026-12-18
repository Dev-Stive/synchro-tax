/**
 * Vérifie les projections SQL, l’isolation tenant et la pagination keyset.
 */
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { encodeCursor } from '../../../common/pagination/cursor';
import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  ListOrganizationSubscriptionsQuerySchema,
  ListPlatformSubscriptionsQuerySchema,
} from './subscriptions.dto';
import {
  IntegrationSubscriptionsRepository,
  type IntegrationSubscriptionRow,
} from './subscriptions.repository';

const context: TenantContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: ['c2b97f0b-9d99-485e-aac9-b6f4a61d52bb'],
};

const subscription: IntegrationSubscriptionRow = {
  id: 'be977535-5957-40ba-9f52-2b4d7f0a3ff3',
  organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerId: '8cbb15e0-34d2-48fd-9dcf-773c609a908f',
  providerCode: 'cm_dgi_atom',
  providerName: 'DGI AToM',
  planId: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
  planCode: 'standard-monthly',
  planName: 'Standard mensuel',
  priceAmount: '12500.00',
  priceCurrency: 'XAF',
  billingInterval: 'monthly',
  includedCapabilities: ['tax.declaration.submit'],
  status: 'active',
  subscribedAt: '2026-12-01T10:15:00.000000Z',
  activatedAt: '2026-12-02T10:15:00.000000Z',
  trialEndsAt: null,
  currentPeriodEnd: '2027-01-01T10:15:00.000000Z',
  cancelledAt: null,
  createdAt: '2026-12-01T10:15:00.000000Z',
};

/** Fournit un runner transactionnel minimal et permet d’inspecter le SQL exécuté. */
function createRepository(initialRows: IntegrationSubscriptionRow[] = []) {
  let rows = initialRows;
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
    repository: new IntegrationSubscriptionsRepository(runner),
    query,
    setRows(value: IntegrationSubscriptionRow[]) {
      rows = value;
    },
  };
}

describe('IntegrationSubscriptionsRepository', () => {
  /** La lecture tenant ajoute toujours le propriétaire comme premier filtre préparé. */
  it('scope la liste organisationnelle et exclut les données de facturation', async () => {
    const harness = createRepository([subscription]);
    const query = ListOrganizationSubscriptionsQuerySchema.parse({
      limit: '10',
      status: 'active',
    });

    await expect(
      harness.repository.listOrganization(
        context,
        subscription.organizationId,
        query,
      ),
    ).resolves.toMatchObject({ rows: [subscription], nextCursor: null });

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('s.organization_id = $1::uuid');
    expect(sql).toContain('s.status = $2');
    expect(sql).toContain('ORDER BY s.created_at DESC, s.id DESC');
    expect(sql).not.toContain('SELECT *');
    expect(sql).not.toContain('billing_reference');
    expect(params).toEqual([subscription.organizationId, 'active', 11]);
  });

  /** Les filtres plateforme et le curseur utilisent exclusivement des paramètres SQL. */
  it('applique les filtres plateforme avec pagination keyset préparée', async () => {
    const nextRow = {
      ...subscription,
      id: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
      createdAt: '2026-11-30T10:15:00.000000Z',
    };
    const harness = createRepository([subscription, nextRow]);
    const cursor = encodeCursor({
      createdAt: subscription.createdAt,
      id: subscription.id,
    });
    const query = ListPlatformSubscriptionsQuerySchema.parse({
      organizationId: subscription.organizationId,
      providerId: subscription.providerId,
      status: 'active',
      cursor,
      limit: '1',
    });

    const page = await harness.repository.listPlatform(context, query);

    expect(page.rows).toEqual([subscription]);
    expect(page.nextCursor).toBeTruthy();
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('s.organization_id = $1::uuid');
    expect(sql).toContain('s.provider_id = $2::uuid');
    expect(sql).toContain('s.status = $3');
    expect(sql).toContain('(s.created_at, s.id) < ($4::timestamptz, $5::uuid)');
    expect(params).toEqual([
      subscription.organizationId,
      subscription.providerId,
      'active',
      subscription.createdAt,
      subscription.id,
      2,
    ]);
  });

  /** Une date ou un UUID de curseur invalide est refusé avant tout SQL. */
  it('rejette un curseur mal formé avant l’accès à la base', async () => {
    const harness = createRepository();
    const cursor = encodeCursor({
      createdAt: 'not-a-date',
      id: 'not-a-uuid',
    });
    const query = ListPlatformSubscriptionsQuerySchema.parse({ cursor });

    await expect(
      harness.repository.listPlatform(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Le détail applique un prédicat tenant au SQL même lorsque la RLS est active. */
  it('ajoute le tenant à la recherche détaillée et borne l’identifiant', async () => {
    const harness = createRepository([subscription]);

    await expect(
      harness.repository.findOrganizationById(
        context,
        subscription.organizationId,
        subscription.id,
      ),
    ).resolves.toBe(subscription);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('s.organization_id = $1');
    expect(sql).toContain('s.id = $2');
    expect(params).toEqual([subscription.organizationId, subscription.id]);
  });
});
