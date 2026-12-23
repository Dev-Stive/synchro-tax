/**
 * Tests unitaires des invariants métier et du mapping public des capacités.
 *
 * Le dépôt est espionné afin de vérifier les décisions de service sans
 * accès PostgreSQL ni réseau.
 */
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateCapabilitySchema,
  ListCapabilitiesQuerySchema,
  UpdateCapabilitySchema,
} from './capabilities.dto';
import {
  CapabilitiesRepository,
  type CapabilityConnection,
  type CapabilityRecord,
} from './capabilities.repository';
import { CapabilitiesService } from './capabilities.service';

/** Contexte plateforme transmis aux opérations de dépôt. */
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [],
  organizationId: null,
  permissions: new Set(['platform.manage_integrations']),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: null,
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

/** Connexion production apte à recevoir une capacité live activée. */
const connection: CapabilityConnection = {
  id: 'f145b72a-08e1-4de5-964d-313be5b57ac0',
  providerId: 'ad0c5d42-ecaf-4f16-95f8-7708ee6f0175',
  providerCode: 'dgi_cm',
  code: 'dgi-cm-production',
  environment: 'production',
  isEnabled: true,
  accessConfirmed: true,
};

/** Projection complète d'une capacité et des détails non secrets de ses parents. */
const record: CapabilityRecord = {
  id: 'a145b72a-08e1-4de5-964d-313be5b57ac0',
  providerId: connection.providerId,
  providerCode: connection.providerCode,
  connectionId: connection.id,
  connectionCode: connection.code,
  connectionEnvironment: connection.environment,
  connectionEnabled: connection.isEnabled,
  accessConfirmed: connection.accessConfirmed,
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

/** Construit un service réel au-dessus d'un runner inerte et espionnable. */
function createService() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new CapabilitiesRepository(runner);
  const service = new CapabilitiesService(repository);
  return { repository, service };
}

describe('CapabilitiesService', () => {
  /** Retourne les lignes de dépôt sous une enveloppe et une projection publiques. */
  it('maps capability pages to the public response shape', async () => {
    const { repository, service } = createService();
    const query = ListCapabilitiesQuerySchema.parse({ limit: '1' });
    const list = vi
      .spyOn(repository, 'list')
      .mockResolvedValue({ rows: [record], nextCursor: 'opaque-cursor' });

    await expect(service.list(context, query)).resolves.toEqual({
      items: [record],
      nextCursor: 'opaque-cursor',
    });
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Refuse les filtres dont les références n'existent pas avant un SELECT de liste. */
  it('returns 404 for a missing provider filter', async () => {
    const { repository, service } = createService();
    const exists = vi
      .spyOn(repository, 'providerExists')
      .mockResolvedValue(false);
    const list = vi.spyOn(repository, 'list');
    const query = ListCapabilitiesQuerySchema.parse({
      providerId: connection.providerId,
    });

    await expect(service.list(context, query)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(exists).toHaveBeenCalledWith(context, connection.providerId);
    expect(list).not.toHaveBeenCalled();
  });

  /** Force toujours les parents du chemin malgré des filtres contradictoires. */
  it('keeps nested listing constrained to the provider and connection path', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findConnection').mockResolvedValue(connection);
    const list = vi
      .spyOn(repository, 'list')
      .mockResolvedValue({ rows: [record], nextCursor: null });
    const otherProvider = 'bd0c5d42-ecaf-4f16-95f8-7708ee6f0175';
    const query = ListCapabilitiesQuerySchema.parse({
      providerId: otherProvider,
      connectionId: otherProvider,
    });

    await service.listForConnection(
      context,
      connection.providerId!,
      connection.id,
      query,
    );

    expect(list).toHaveBeenCalledWith(context, {
      ...query,
      providerId: connection.providerId,
      connectionId: connection.id,
    });
  });

  /** Crée une capacité live seulement sur une connexion production prête. */
  it('creates a live capability when production access is confirmed', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findConnection').mockResolvedValue(connection);
    vi.spyOn(repository, 'findCapabilityType').mockResolvedValue({
      code: 'payment.collect',
      category: 'payment',
      description: 'Collect a payment',
    });
    const create = vi.spyOn(repository, 'create').mockResolvedValue(record);
    const dto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
      mode: 'live',
      isEnabled: true,
    });

    await expect(
      service.create(context, connection.providerId!, connection.id, dto),
    ).resolves.toEqual(record);
    expect(create).toHaveBeenCalledWith(context, connection.id, dto);
  });

  /** Bloque les modes sandbox non compatibles avant l'écriture SQL. */
  it('rejects sandbox mode on a production connection', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findConnection').mockResolvedValue(connection);
    vi.spyOn(repository, 'findCapabilityType').mockResolvedValue({
      code: 'payment.collect',
      category: 'payment',
      description: 'Collect a payment',
    });
    const create = vi.spyOn(repository, 'create');
    const dto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
      mode: 'sandbox',
    });

    await expect(
      service.create(context, connection.providerId!, connection.id, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  /** Revalide le nouvel état live fusionné avec les valeurs actuelles. */
  it('rejects live activation when the parent connection is not ready', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue({
      ...record,
      mode: 'disabled',
      isEnabled: false,
      connectionEnabled: false,
    });
    const update = vi.spyOn(repository, 'update');
    const patch = UpdateCapabilitySchema.parse({
      mode: 'live',
      isEnabled: true,
    });

    await expect(
      service.update(
        context,
        connection.providerId!,
        connection.id,
        record.id,
        patch,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  /** Autorise les paramètres non liés à l'état même si la connexion est en pause. */
  it('allows tuning a disabled parent without changing capability state', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue({
      ...record,
      connectionEnabled: false,
    });
    const updated = vi.spyOn(repository, 'update').mockResolvedValue({
      ...record,
      timeoutMs: 15_000,
      connectionEnabled: false,
    });
    const patch = UpdateCapabilitySchema.parse({ timeoutMs: 15_000 });

    await expect(
      service.update(
        context,
        connection.providerId!,
        connection.id,
        record.id,
        patch,
      ),
    ).resolves.toMatchObject({ timeoutMs: 15_000 });
    expect(updated).toHaveBeenCalledWith(
      context,
      record.id,
      connection.id,
      connection.providerId,
      patch,
    );
  });

  /** Garde la suppression d'une capacité active explicite et sans effets SQL. */
  it('refuses to delete an enabled capability', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue(record);
    const remove = vi.spyOn(repository, 'delete');

    await expect(
      service.delete(context, connection.providerId!, connection.id, record.id),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(remove).not.toHaveBeenCalled();
  });

  /** Propage un conflit FK sûr lorsque des routes référencent une capacité désactivée. */
  it('propagates safe route-dependency conflicts', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findById').mockResolvedValue({
      ...record,
      isEnabled: false,
    });
    const conflict = new ConflictException('safe route conflict');
    vi.spyOn(repository, 'delete').mockRejectedValue(conflict);

    await expect(
      service.delete(context, connection.providerId!, connection.id, record.id),
    ).rejects.toBe(conflict);
  });

  /** Refuse les types absents du catalogue avant d'insérer une configuration. */
  it('returns 404 when the capability code is not in the seeded catalogue', async () => {
    const { repository, service } = createService();
    vi.spyOn(repository, 'findConnection').mockResolvedValue(connection);
    vi.spyOn(repository, 'findCapabilityType').mockResolvedValue(null);
    const create = vi.spyOn(repository, 'create');
    const dto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
    });

    await expect(
      service.create(context, connection.providerId!, connection.id, dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(create).not.toHaveBeenCalled();
  });
});
