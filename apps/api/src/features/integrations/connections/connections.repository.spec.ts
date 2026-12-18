/**
 * Tests SQL du dépôt de connexions.
 *
 * Un runner transactionnel simulé vérifie les projections, la pagination,
 * les paramètres préparés, les colonnes Vault internes et les conflits de
 * clés étrangères sans se connecter à PostgreSQL.
 */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { encodeCursor } from '../../../common/pagination/cursor';
import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateConnectionSchema,
  ListConnectionsQuerySchema,
} from './connections.dto';
import {
  ConnectionsRepository,
  type ConnectionRecord,
} from './connections.repository';

/** Contexte plateforme associé à chaque transaction simulée. */
const context: TenantContext = { userId: 'user-id', organizationIds: [] };

/** Enregistrement représentatif retourné par les projections du dépôt. */
const connection: ConnectionRecord = {
  id: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  providerId: 'ad0c5d42-ecaf-4f16-95f8-7708ee6f0175',
  code: 'dgi-cm-production',
  kind: 'tax_administration',
  environment: 'production',
  label: 'DGI Cameroon production',
  isEnabled: false,
  isPrimary: false,
  baseUrl: 'https://api.example.test/v1',
  secretReference: 'vault://d6e2e8a4-7423-4ad0-8e80-c377ffec001f',
  accessConfirmed: false,
  evidenceReference: null,
  countryCode: 'CM',
  secretRotatedAt: '2026-09-10T08:30:00.000000Z',
  secretExpiresAt: null,
  sortOrder: 0,
  createdAt: '2026-09-10T08:30:00.000000Z',
  updatedAt: '2026-09-10T08:30:00.000000Z',
};

/** Construit le dépôt autour d'un client transactionnel contrôlé par le test. */
function createRepository(
  initialRows: ConnectionRecord[] = [],
  initialRowCount = initialRows.length,
) {
  let rows = initialRows;
  let rowCount = initialRowCount;
  let failure: unknown;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => {
    if (failure) throw failure;
    return { rows, rowCount };
  });
  const runner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;
  const repository = new ConnectionsRepository(runner);
  return {
    repository,
    query,
    setRows(value: ConnectionRecord[]) {
      rows = value;
      rowCount = value.length;
    },
    setFailure(value: unknown) {
      failure = value;
    },
    setRowCount(value: number) {
      rowCount = value;
    },
  };
}

describe('ConnectionsRepository', () => {
  /** Ne sélectionne que les colonnes prévues et lie les deux identifiants. */
  it('finds by connection and provider without SELECT *', async () => {
    const harness = createRepository([connection]);

    await expect(
      harness.repository.findById(
        context,
        connection.id,
        connection.providerId!,
      ),
    ).resolves.toBe(connection);

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('FROM integration_connections');
    expect(sql).toContain('AND provider_id = $2');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([connection.id, connection.providerId]);
  });

  /** Compose filtres, curseur keyset et valeurs préparées sans interpolation. */
  it('lists filtered connections with stable keyset pagination', async () => {
    const second = {
      ...connection,
      id: 'f245b72a-08e1-4de5-964d-313be5b57ac0',
    };
    const harness = createRepository([connection, second]);
    const cursor = encodeCursor({
      createdAt: connection.createdAt,
      id: connection.id,
    });
    const query = ListConnectionsQuerySchema.parse({
      providerId: connection.providerId,
      kind: 'tax_administration',
      environment: 'production',
      isEnabled: 'false',
      countryCode: 'CM',
      q: 'dgi_%',
      cursor,
      limit: '1',
    });

    const result = await harness.repository.list(context, query);

    expect(result.rows).toEqual([connection]);
    expect(result.nextCursor).toBeTruthy();
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('(created_at, id) < ($7, $8)');
    expect(sql).toContain('ORDER BY created_at DESC, id DESC');
    expect(sql).not.toContain('dgi_%');
    expect(params).toEqual([
      connection.providerId,
      'tax_administration',
      'production',
      false,
      'CM',
      '%dgi\\_\\%%',
      connection.createdAt,
      connection.id,
      2,
    ]);
  });

  /** Vérifie que le plaintext n'entre jamais dans les arguments SQL. */
  it('inserts a validated connection using only the opaque Vault reference', async () => {
    const harness = createRepository([connection]);
    const dto = CreateConnectionSchema.parse({
      code: 'dgi-cm-production',
      kind: 'tax_administration',
      environment: 'production',
      label: 'DGI Cameroon production',
      secret: 'never-send-this-to-sql',
      accessConfirmed: true,
      isEnabled: true,
      evidenceReference: 'ticket-ops-2026-041',
    });
    const { secret: _plaintext, ...fields } = dto;

    await expect(
      harness.repository.create(context, connection.providerId!, fields, {
        reference: connection.secretReference,
        rotatedAt: connection.secretRotatedAt,
      }),
    ).resolves.toBe(connection);

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO integration_connections');
    expect(sql).toContain('secret_reference');
    expect(sql).toContain('RETURNING');
    expect(sql).not.toContain('SELECT *');
    expect(params).toContain(connection.secretReference);
    expect(params).not.toContain('never-send-this-to-sql');
  });

  /** Met à jour seulement les champs explicitement prévus et le pointeur Vault. */
  it('updates whitelisted fields with parameterized values and secret metadata', async () => {
    const harness = createRepository([connection]);
    const result = await harness.repository.update(
      context,
      connection.providerId!,
      connection.id,
      { label: 'Renamed connection', countryCode: null },
      {
        reference: 'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
        rotatedAt: '2026-10-01T10:00:00.000Z',
      },
    );

    expect(result).toBe(connection);
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('label = $1');
    expect(sql).toContain('country_code = $2::char(2)');
    expect(sql).toContain('secret_reference = $3');
    expect(sql).toContain('secret_rotated_at = $4::timestamptz');
    expect(params).toEqual([
      'Renamed connection',
      null,
      'vault://4a570aa4-e6b0-4b73-a2c7-79b7ca4a6235',
      '2026-10-01T10:00:00.000Z',
      connection.id,
      connection.providerId,
    ]);
  });

  /** Empêche une instruction SET vide si le dépôt est appelé sous la frontière Zod. */
  it('rejects empty SQL patches', async () => {
    const harness = createRepository();

    await expect(
      harness.repository.update(
        context,
        connection.providerId!,
        connection.id,
        {},
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Convertit les dépendances FK en conflit sûr sans divulguer SQL. */
  it('maps dependent deletion to a safe 409', async () => {
    const harness = createRepository();
    harness.setFailure(
      Object.assign(new Error('private database detail'), { code: '23503' }),
    );

    await expect(
      harness.repository.delete(context, connection.providerId!, connection.id),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
      response: expect.objectContaining({
        code: 'integrations.connection_in_use',
        detail: expect.not.stringContaining('private database detail'),
      }),
    });
    expect(harness.query.mock.calls[0][1]).toEqual([
      connection.id,
      connection.providerId,
    ]);
  });
});
