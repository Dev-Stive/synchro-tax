/**
 * Vérifie les lectures SQL bornées et la minimisation des données webhook.
 */
import { BadRequestException } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import { ListInboundEventsQuerySchema } from './inbound-events.dto';
import {
  InboundEventsRepository,
  type InboundEventRecord,
} from './inbound-events.repository';

/** Contexte d’administration plateforme transmis à la RLS. */
const context: TenantContext = { userId: 'admin-id', organizationIds: [] };

/** Projection publique représentative d’un webhook, sans payload brut. */
const inboundEvent: InboundEventRecord = {
  id: '9274',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  providerEventId: 'evt_01JH7D1KQ2M7',
  eventType: 'payment.succeeded',
  signatureVerified: true,
  receivedAt: '2026-12-16T21:16:54.550000Z',
  processedAt: null,
  processingStatus: 'pending',
};

/** Prépare un dépôt dont les lignes SQL sont fournies par les tests. */
function createRepository(initialRows: InboundEventRecord[] = []) {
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
    repository: new InboundEventsRepository(runner),
    query,
    setRows(nextRows: InboundEventRecord[]) {
      rows = nextRows;
    },
  };
}

describe('InboundEventsRepository', () => {
  /** Filtre les statuts sans sélectionner les colonnes brutes sensibles. */
  it('applique les filtres de traitement et exclut payload et erreur libre', async () => {
    const second = { ...inboundEvent, id: '9273' };
    const harness = createRepository([inboundEvent, second]);
    const query = ListInboundEventsQuerySchema.parse({
      limit: '1',
      connectionId: inboundEvent.connectionId,
      eventType: inboundEvent.eventType,
      signatureVerified: 'true',
      processingStatus: 'pending',
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-31T23:59:59Z',
    });

    const page = await harness.repository.list(context, query);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('e.connection_id = $1::uuid');
    expect(sql).toContain('e.event_type = $2');
    expect(sql).toContain('e.signature_verified = $3');
    expect(sql).toContain(
      'e.processed_at IS NULL AND e.processing_error IS NULL',
    );
    expect(sql).toContain('e.received_at >= $4::timestamptz');
    expect(sql).toContain('e.received_at <= $5::timestamptz');
    expect(sql).toContain('ORDER BY e.received_at DESC, e.id DESC');
    expect(sql).not.toContain('SELECT *');
    expect(sql).not.toContain('e.payload');
    expect(sql).not.toContain('AS "processingError"');
    expect(params).toEqual([
      inboundEvent.connectionId,
      inboundEvent.eventType,
      true,
      '2026-12-01T00:00:00Z',
      '2026-12-31T23:59:59Z',
      2,
    ]);
    expect(page.rows).toEqual([inboundEvent]);
    expect(page.nextCursor).toBe(
      Buffer.from(
        JSON.stringify({
          receivedAt: inboundEvent.receivedAt,
          id: inboundEvent.id,
        }),
        'utf8',
      ).toString('base64url'),
    );
  });

  /** Applique un curseur composite date/id sur le journal trié par réception. */
  it('reprend la pagination avec une borne composite validée', async () => {
    const cursor = Buffer.from(
      JSON.stringify({
        receivedAt: inboundEvent.receivedAt,
        id: inboundEvent.id,
      }),
      'utf8',
    ).toString('base64url');
    const harness = createRepository([]);
    const query = ListInboundEventsQuerySchema.parse({ cursor, limit: '4' });

    await harness.repository.list(context, query);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain(
      '(e.received_at, e.id) < ($1::timestamptz, $2::bigint)',
    );
    expect(params).toEqual([inboundEvent.receivedAt, inboundEvent.id, 5]);
  });

  /** Refuse les curseurs mal formés avant l’accès SQL. */
  it('rejette un curseur invalide sans exécuter de requête', async () => {
    const harness = createRepository([]);
    const query = ListInboundEventsQuerySchema.parse({ cursor: 'bad-cursor' });

    await expect(
      harness.repository.list(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Empêche de consulter un événement via une connexion parente différente. */
  it('lie la connexion parente et l’identifiant bigint au détail', async () => {
    const harness = createRepository([inboundEvent]);

    await harness.repository.findForConnection(
      context,
      inboundEvent.connectionId,
      inboundEvent.id,
    );
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('e.connection_id = $1::uuid');
    expect(sql).toContain('e.id = $2::bigint');
    expect(params).toEqual([inboundEvent.connectionId, inboundEvent.id]);
  });

  /** Vérifie le parent sans consulter ni charger son contenu sensible. */
  it('vérifie l’existence de la connexion avant la liste imbriquée', async () => {
    const harness = createRepository([]);

    await harness.repository.connectionExists(
      context,
      inboundEvent.connectionId,
    );
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toBe(
      'SELECT id FROM integration_connections WHERE id = $1::uuid',
    );
    expect(params).toEqual([inboundEvent.connectionId]);
  });
});
