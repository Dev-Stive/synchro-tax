/**
 * Vérifie les requêtes SQL bornées et les projections expurgées du journal.
 */
import { BadRequestException } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import { ListExchangesQuerySchema } from './exchanges.dto';
import {
  ExchangesRepository,
  type ExchangeRecord,
} from './exchanges.repository';

/** Contexte d’administration plateforme transmis à la RLS. */
const context: TenantContext = { userId: 'admin-id', organizationIds: [] };

/** Projection non sensible représentative d’un échange enregistré. */
const exchange: ExchangeRecord = {
  id: '1842',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  direction: 'outbound',
  operation: 'payment.collect',
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  relatedObjectType: 'payment_attempt',
  relatedObjectId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  capabilityCode: 'payment.collect',
  routeStep: 1,
  attemptNo: 1,
  httpStatus: 200,
  errorCode: null,
  durationMs: 385,
  occurredAt: '2026-12-16T21:16:54.550000Z',
};

/** Prépare un dépôt avec des réponses SQL contrôlées par les tests. */
function createRepository(initialRows: ExchangeRecord[] = []) {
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
    runAsSystem: async (
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;

  return {
    repository: new ExchangesRepository(runner),
    query,
    setRows(nextRows: unknown[]) {
      rows = nextRows;
    },
  };
}

describe('ExchangesRepository', () => {
  /** Persiste aussi le fallback sans connexion via la ressource append-only. */
  it('crée un échange normalisé avec son contexte métier et ses métadonnées expurgées', async () => {
    const harness = createRepository();
    harness.setRows([{ id: '1843' }]);

    await expect(
      harness.repository.create({
        connectionId: null,
        direction: 'outbound',
        operation: 'payment.collect',
        correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
        relatedObject: {
          type: 'integration_subscription_charge',
          id: '469e5527-99b3-4fea-88a0-368a83d00d80',
        },
        requestMeta: { capability: 'payment.collect', route_step: 2 },
        responseMeta: { fallback_kind: 'queue' },
        httpStatus: null,
        errorCode: null,
        durationMs: 0,
        capabilityCode: 'payment.collect',
        routeStep: 2,
        attemptNo: 1,
        fallbackReason: 'all_routes_failed',
      }),
    ).resolves.toBe('1843');

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO integration_exchanges');
    expect(sql).toContain('RETURNING id::text AS id');
    expect(params).toEqual([
      null,
      'outbound',
      'payment.collect',
      exchange.correlationId,
      'integration_subscription_charge',
      exchange.relatedObjectId,
      JSON.stringify({ capability: 'payment.collect', route_step: 2 }),
      JSON.stringify({ fallback_kind: 'queue' }),
      null,
      null,
      0,
      'payment.collect',
      2,
      1,
      'all_routes_failed',
    ]);
  });

  /** Borne la page et lie tous les filtres SQL comme paramètres. */
  it('construit une page keyset avec filtres paramétrés et colonnes explicites', async () => {
    const second = { ...exchange, id: '1841' };
    const harness = createRepository([exchange, second]);
    const query = ListExchangesQuerySchema.parse({
      limit: '1',
      connectionId: exchange.connectionId,
      direction: 'outbound',
      operation: exchange.operation,
      correlationId: exchange.correlationId,
      httpStatus: '200',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-31T23:59:59Z',
    });

    const page = await harness.repository.list(context, query);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('e.connection_id = $1::uuid');
    expect(sql).toContain('e.direction = $2::exchange_direction');
    expect(sql).toContain('e.operation = $3');
    expect(sql).toContain('e.correlation_id = $4::uuid');
    expect(sql).toContain('e.http_status = $5');
    expect(sql).toContain('e.occurred_at >= $6::timestamptz');
    expect(sql).toContain('e.occurred_at <= $7::timestamptz');
    expect(sql).toContain('ORDER BY e.occurred_at DESC, e.id DESC');
    expect(sql).not.toContain('SELECT *');
    expect(sql).not.toContain('request_meta');
    expect(sql).not.toContain('response_meta');
    expect(sql).not.toContain('fallback_reason');
    expect(params).toEqual([
      exchange.connectionId,
      'outbound',
      exchange.operation,
      exchange.correlationId,
      200,
      '2026-12-01T00:00:00Z',
      '2026-12-31T23:59:59Z',
      2,
    ]);
    expect(page.rows).toEqual([exchange]);
    expect(page.nextCursor).toBe(
      Buffer.from(
        JSON.stringify({
          occurredAt: exchange.occurredAt,
          id: exchange.id,
        }),
        'utf8',
      ).toString('base64url'),
    );
  });

  /** Ajoute les deux bornes du curseur composite à la page suivante. */
  it('applique un curseur date/identifiant validé sans décaler les filtres', async () => {
    const cursor = Buffer.from(
      JSON.stringify({
        occurredAt: exchange.occurredAt,
        id: exchange.id,
      }),
      'utf8',
    ).toString('base64url');
    const harness = createRepository([]);
    const query = ListExchangesQuerySchema.parse({ cursor, limit: '7' });

    await harness.repository.list(context, query);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain(
      '(e.occurred_at, e.id) < ($1::timestamptz, $2::bigint)',
    );
    expect(params).toEqual([exchange.occurredAt, exchange.id, 8]);
  });

  /** Rejette les curseurs malformés sans lancer de requête. */
  it('refuse un curseur invalide avant toute requête SQL', async () => {
    const harness = createRepository([]);
    const query = ListExchangesQuerySchema.parse({ cursor: 'not-a-cursor' });

    await expect(
      harness.repository.list(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Conserve le lien parent quand un détail est chargé depuis une connexion. */
  it('lie le parent et le bigint dans la recherche imbriquée', async () => {
    const harness = createRepository([exchange]);

    await harness.repository.findForConnection(
      context,
      exchange.connectionId!,
      exchange.id,
    );
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('e.connection_id = $1::uuid');
    expect(sql).toContain('e.id = $2::bigint');
    expect(params).toEqual([exchange.connectionId, exchange.id]);
  });

  /** Vérifie le parent dans la même politique RLS que le journal. */
  it('vérifie l’existence de la connexion par une projection explicite', async () => {
    const harness = createRepository([{ ...exchange }]);

    await harness.repository.connectionExists(context, exchange.connectionId!);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toBe(
      'SELECT id FROM integration_connections WHERE id = $1::uuid',
    );
    expect(params).toEqual([exchange.connectionId]);
  });
});
