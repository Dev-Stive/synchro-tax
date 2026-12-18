/**
 * Tests de contrat HTTP du contrôleur plateforme des connexions.
 *
 * Le vrai service et le vrai dépôt sont instanciés sans pool; les méthodes
 * applicatives sont espionnées pour vérifier le contexte, les filtres et les
 * identifiants de relation transmis par chaque route.
 */
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateConnectionSchema,
  type ConnectionResponse,
  ListConnectionsQuerySchema,
  UpdateConnectionSchema,
} from './connections.dto';
import {
  ConnectionsRepository,
  type ConnectionRecord,
} from './connections.repository';
import { ConnectionsController } from './connections.controller';
import { ConnectionsService } from './connections.service';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';

/** Enregistrement témoin complet, tel que projeté dans une réponse HTTP. */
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

/** Contexte authentifié de plateforme construit par les guards globaux. */
const context: RequestContext = {
  userId: '4a7e4f29-70bf-4f70-ae40-b600a63c6177',
  organizationIds: [],
  organizationId: null,
  permissions: new Set([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]),
  user: null,
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: null,
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};

/** Construit le contrôleur avec un service réel et un coffre simulé. */
function createController() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new ConnectionsRepository(runner);
  const secrets = {
    store: vi.fn(),
    resolve: vi.fn(),
    delete: vi.fn(),
  };
  const service = new ConnectionsService(repository, secrets);
  const controller = new ConnectionsController(service);
  return { controller, service, secrets };
}

describe('ConnectionsController', () => {
  /** Transmet contexte, filtres et curseur à la liste transverse. */
  it('delegates the global list with the authenticated context', async () => {
    const { controller, service } = createController();
    const query = ListConnectionsQuerySchema.parse({
      providerId: connection.providerId,
      limit: '20',
      isEnabled: 'false',
    });
    const page = { items: [], nextCursor: null };
    const list = vi.spyOn(service, 'list').mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Les opérations imbriquées conservent le fournisseur parent de la route. */
  it('delegates provider-scoped list, create, update, and detail', async () => {
    const { controller, service } = createController();
    const query = ListConnectionsQuerySchema.parse({ limit: '10' });
    const createDto = CreateConnectionSchema.parse({
      code: 'dgi-cm-production',
      kind: 'tax_administration',
      environment: 'production',
      label: 'DGI Cameroon production',
    });
    const updateDto = UpdateConnectionSchema.parse({ label: 'DGI CM' });
    const response: ConnectionResponse = {
      id: connection.id,
      providerId: connection.providerId,
      code: connection.code,
      kind: connection.kind,
      environment: connection.environment,
      label: connection.label,
      isEnabled: connection.isEnabled,
      isPrimary: connection.isPrimary,
      baseUrl: connection.baseUrl,
      hasSecret: true,
      accessConfirmed: connection.accessConfirmed,
      evidenceReference: connection.evidenceReference,
      countryCode: connection.countryCode,
      secretRotatedAt: connection.secretRotatedAt,
      secretExpiresAt: connection.secretExpiresAt,
      sortOrder: connection.sortOrder,
      createdAt: connection.createdAt,
      updatedAt: connection.updatedAt,
    };
    const page = { items: [], nextCursor: null };
    const list = vi.spyOn(service, 'listForProvider').mockResolvedValue(page);
    const create = vi.spyOn(service, 'create').mockResolvedValue(response);
    const update = vi.spyOn(service, 'update').mockResolvedValue(response);
    const findById = vi.spyOn(service, 'findById').mockResolvedValue(response);

    await controller.listForProvider(context, connection.providerId!, query);
    await controller.create(context, connection.providerId!, createDto);
    await controller.update(
      context,
      connection.providerId!,
      connection.id,
      updateDto,
    );
    await controller.findById(context, connection.id);
    await controller.findForProvider(
      context,
      connection.providerId!,
      connection.id,
    );

    expect(list).toHaveBeenCalledWith(context, connection.providerId, query);
    expect(create).toHaveBeenCalledWith(
      context,
      connection.providerId,
      createDto,
    );
    expect(update).toHaveBeenCalledWith(
      context,
      connection.providerId,
      connection.id,
      updateDto,
    );
    expect(findById).toHaveBeenNthCalledWith(1, context, connection.id);
    expect(findById).toHaveBeenNthCalledWith(
      2,
      context,
      connection.id,
      connection.providerId,
    );
  });

  /** Attend les mutations destructives et de révocation avant leur réponse HTTP. */
  it('awaits credential revocation and connection deletion', async () => {
    const { controller, service } = createController();
    const removeSecret = vi
      .spyOn(service, 'removeSecret')
      .mockResolvedValue(undefined);
    const remove = vi.spyOn(service, 'delete').mockResolvedValue(undefined);

    await expect(
      controller.removeSecret(context, connection.providerId!, connection.id),
    ).resolves.toBeUndefined();
    await expect(
      controller.delete(context, connection.providerId!, connection.id),
    ).resolves.toBeUndefined();

    expect(removeSecret).toHaveBeenCalledWith(
      context,
      connection.providerId,
      connection.id,
    );
    expect(remove).toHaveBeenCalledWith(
      context,
      connection.providerId,
      connection.id,
    );
  });

  /** Vérifie le garde plateforme et la permission issue du seed existant. */
  it('declares the platform role guard and integration-management permission', () => {
    const reflector = new Reflector();
    const permissions = reflector.get(
      PERMISSION_METADATA_KEY,
      ConnectionsController,
    );
    const guards = Reflect.getMetadata('__guards__', ConnectionsController) as
      unknown[] | undefined;

    expect(permissions).toContain(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE);
    expect(guards).toContain(PlatformRoleGuard);
  });
});
