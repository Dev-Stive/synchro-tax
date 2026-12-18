/**
 * Tests SQL du dépôt de capacités.
 *
 * Un runner transactionnel simulé vérifie les projections, paramètres,
 * pagination keyset par UUID et traduction sûre des contraintes, sans base.
 */
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateCapabilitySchema,
  ListCapabilitiesQuerySchema,
  UpdateCapabilitySchema,
} from './capabilities.dto';
import {
  CapabilitiesRepository,
  type CapabilityRecord,
} from './capabilities.repository';

/** Contexte plateforme associé à la transaction simulée. */
const context: TenantContext = { userId: 'user-id', organizationIds: [] };

/** Ligne enrichie représentative de la projection SQL du dépôt. */
const capability: CapabilityRecord = {
  id: 'a145b72a-08e1-4de5-964d-313be5b57ac0',
  providerId: 'ad0c5d42-ecaf-4f16-95f8-7708ee6f0175',
  providerCode: 'dgi_cm',
  connectionId: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  connectionCode: 'dgi-cm-production',
  connectionEnvironment: 'production',
  connectionEnabled: true,
  accessConfirmed: true,
  capabilityCode: 'payment.collect',
  category: 'payment',
  description: 'Collect a payment',
  mode: 'live',
  isEnabled: true,
  timeoutMs: 10_000,
  maxRetries: 3,
  breakerThreshold: 5,
  breakerCooldownSeconds: 60,
  lastVerifiedAt: null,
};

/** Construit un dépôt avec des réponses de requêtes SQL contrôlées. */
function createRepository(
  initialRows: CapabilityRecord[] = [],
  initialRowCount = initialRows.length,
) {
  let rows: unknown[] = initialRows;
  let rowCount = initialRowCount;
  let failure: unknown;
  let queryIndex = 0;
  const query = vi.fn(async (_sql: string, _params?: unknown[]) => {
    if (failure) throw failure;
    const result = { rows, rowCount };
    queryIndex += 1;
    if (queryIndex > 1) queryIndex = 1;
    return result;
  });
  const runner = {
    run: async (
      _ctx: TenantContext,
      operation: (transaction: TenantQuery) => Promise<unknown>,
    ) => operation({ query } as unknown as TenantQuery),
  } as unknown as TenantContextRunner;
  const repository = new CapabilitiesRepository(runner);
  return {
    repository,
    query,
    setRows(value: unknown[]) {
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

describe('CapabilitiesRepository', () => {
  /** Ne sélectionne que les colonnes attendues et lie les parents en paramètres. */
  it('finds a capability only under its provider and connection', async () => {
    const harness = createRepository([capability]);

    await expect(
      harness.repository.findById(
        context,
        capability.id,
        capability.connectionId,
        capability.providerId!,
      ),
    ).resolves.toBe(capability);

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('FROM integration_capabilities cap');
    expect(sql).toContain('cap.connection_id = $2');
    expect(sql).toContain('conn.provider_id = $3');
    expect(sql).not.toContain('SELECT *');
    expect(params).toEqual([
      capability.id,
      capability.connectionId,
      capability.providerId,
    ]);
  });

  /** Pagine sur UUID sans dépendre de colonnes created_at absentes du schéma. */
  it('uses a stable UUID keyset cursor and explicit filters', async () => {
    const second = {
      ...capability,
      id: 'b145b72a-08e1-4de5-964d-313be5b57ac0',
    };
    const cursor = Buffer.from(
      JSON.stringify({ id: capability.id }),
      'utf8',
    ).toString('base64url');
    const harness = createRepository([capability, second]);
    const query = ListCapabilitiesQuerySchema.parse({
      providerId: capability.providerId,
      connectionId: capability.connectionId,
      capabilityCode: 'payment.collect',
      mode: 'live',
      isEnabled: 'true',
      cursor,
      limit: '1',
    });

    const result = await harness.repository.list(context, query);

    expect(result.rows).toEqual([capability]);
    expect(result.nextCursor).toBeTruthy();
    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('cap.id > $6::uuid');
    expect(sql).toContain('ORDER BY cap.id ASC');
    expect(sql).not.toContain('created_at');
    expect(sql).not.toContain(capability.id);
    expect(params).toEqual([
      capability.connectionId,
      capability.providerId,
      'payment.collect',
      'live',
      true,
      capability.id,
      2,
    ]);
  });

  /** Rejette un curseur invalide avant toute requête SQL. */
  it('rejects malformed cursors without querying the database', async () => {
    const harness = createRepository();
    const query = ListCapabilitiesQuerySchema.parse({
      cursor: 'not-a-valid-cursor',
    });

    await expect(
      harness.repository.list(context, query),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Crée avec les valeurs validées, sans interpolation de données client. */
  it('inserts a capability using prepared values and reads its safe projection', async () => {
    const harness = createRepository([capability]);
    const dto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
      mode: 'live',
      isEnabled: true,
    });
    harness.setRows([{ id: capability.id }]);
    const selectRows = [capability];
    let call = 0;
    harness.query.mockImplementation(async (_sql, _params) => {
      call += 1;
      return {
        rows: call === 1 ? [{ id: capability.id }] : selectRows,
        rowCount: 1,
      };
    });

    await expect(
      harness.repository.create(context, capability.connectionId, dto),
    ).resolves.toEqual(capability);

    const [insertSql, params] = harness.query.mock.calls[0];
    expect(insertSql).toContain('INSERT INTO integration_capabilities');
    expect(insertSql).toContain('RETURNING id');
    expect(insertSql).not.toContain('SELECT *');
    expect(params).toEqual([
      capability.connectionId,
      'payment.collect',
      'live',
      true,
      10_000,
      3,
      5,
      60,
    ]);
  });

  /** Permet les paramètres configurables, sans pouvoir modifier le code des routes. */
  it('updates only whitelisted configuration fields and returns a fresh projection', async () => {
    const harness = createRepository();
    const dto = UpdateCapabilitySchema.parse({
      timeoutMs: 15_000,
      mode: 'live',
    });
    let call = 0;
    harness.query.mockImplementation(async (_sql, _params) => {
      call += 1;
      return {
        rows: call === 1 ? [{ id: capability.id }] : [capability],
        rowCount: 1,
      };
    });

    await expect(
      harness.repository.update(
        context,
        capability.id,
        capability.connectionId,
        capability.providerId!,
        dto,
      ),
    ).resolves.toEqual(capability);

    const [sql, params] = harness.query.mock.calls[0];
    expect(sql).toContain('timeout_ms = $1');
    expect(sql).toContain('mode = $2::integration_mode');
    expect(sql).toContain('RETURNING cap.id');
    expect(sql).not.toContain('capability_code =');
    expect(params).toEqual([
      15_000,
      'live',
      capability.id,
      capability.connectionId,
      capability.providerId,
    ]);
  });

  /** Refuse les patchs vides avant de construire une instruction UPDATE. */
  it('rejects empty SQL patches', async () => {
    const harness = createRepository();
    const dto = UpdateCapabilitySchema.safeParse({});
    expect(dto.success).toBe(false);
    expect(harness.query).not.toHaveBeenCalled();
  });

  /** Convertit les références de route en conflit sans révéler le message SQL. */
  it('maps dependent deletion to a safe conflict response', async () => {
    const harness = createRepository();
    harness.setFailure(
      Object.assign(new Error('private database detail'), { code: '23503' }),
    );

    await expect(
      harness.repository.delete(
        context,
        capability.id,
        capability.connectionId,
        capability.providerId!,
      ),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
    });
  });

  /** Traduit un doublon de connexion/type en conflit et masque la contrainte SQL. */
  it('maps duplicate connection capability to a safe conflict', async () => {
    const harness = createRepository();
    harness.setFailure(
      Object.assign(new Error('private duplicate detail'), { code: '23505' }),
    );
    const dto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
    });

    await expect(
      harness.repository.create(context, capability.connectionId, dto),
    ).rejects.toMatchObject({
      constructor: ConflictException,
      status: 409,
    });
  });
});
