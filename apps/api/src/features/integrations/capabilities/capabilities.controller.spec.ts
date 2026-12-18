/**
 * Tests de contrat du contrôleur plateforme des capacités.
 *
 * Les tests appellent les handlers directement avec un service espionné et
 * inspectent les métadonnées Nest; aucune connexion réseau ou SQL n'est créée.
 */
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { TenantContextRunner } from '../../../database/tenant-context';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreateCapabilitySchema,
  ListCapabilitiesQuerySchema,
  UpdateCapabilitySchema,
} from './capabilities.dto';
import {
  CapabilitiesRepository,
  type CapabilityRecord,
} from './capabilities.repository';
import { CapabilitiesController } from './capabilities.controller';
import { CapabilitiesService } from './capabilities.service';

/** Contexte de requête plateforme fourni par les guards globaux. */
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

/** Projection complète retournée par les handlers de test. */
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

/** Construit un contrôleur réel, avec un dépôt dont le runner n'est pas appelé. */
function createController() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new CapabilitiesRepository(runner);
  const service = new CapabilitiesService(repository);
  return { controller: new CapabilitiesController(service), service };
}

describe('CapabilitiesController', () => {
  /** Transmet le contexte et les filtres validés au service de liste. */
  it('passes list context and validated query to the service', async () => {
    const { controller, service } = createController();
    const query = ListCapabilitiesQuerySchema.parse({
      limit: '25',
      capabilityCode: 'payment.collect',
    });
    const page = { items: [capability], nextCursor: null };
    const list = vi.spyOn(service, 'list').mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Délègue la liste imbriquée avec les UUID des parents du chemin. */
  it('delegates nested capability listing with both parent identifiers', async () => {
    const { controller, service } = createController();
    const query = ListCapabilitiesQuerySchema.parse({});
    const page = { items: [capability], nextCursor: null };
    const list = vi.spyOn(service, 'listForConnection').mockResolvedValue(page);

    await controller.listForConnection(
      context,
      capability.providerId!,
      capability.connectionId,
      query,
    );

    expect(list).toHaveBeenCalledWith(
      context,
      capability.providerId,
      capability.connectionId,
      query,
    );
  });

  /** Transmet les corps Zod normalisés aux opérations de mutation. */
  it('delegates creation and patch with their parent and resource identifiers', async () => {
    const { controller, service } = createController();
    const createDto = CreateCapabilitySchema.parse({
      capabilityCode: 'payment.collect',
      mode: 'sandbox',
    });
    const updateDto = UpdateCapabilitySchema.parse({
      timeoutMs: 15_000,
      maxRetries: 4,
    });
    const create = vi.spyOn(service, 'create').mockResolvedValue(capability);
    const update = vi.spyOn(service, 'update').mockResolvedValue(capability);

    await controller.create(
      context,
      capability.providerId!,
      capability.connectionId,
      createDto,
    );
    await controller.update(
      context,
      capability.providerId!,
      capability.connectionId,
      capability.id,
      updateDto,
    );

    expect(create).toHaveBeenCalledWith(
      context,
      capability.providerId,
      capability.connectionId,
      createDto,
    );
    expect(update).toHaveBeenCalledWith(
      context,
      capability.providerId,
      capability.connectionId,
      capability.id,
      updateDto,
    );
  });

  /** Attend la suppression pour exposer tout conflit de route au filtre Nest. */
  it('awaits deletion and propagates completion', async () => {
    const { controller, service } = createController();
    const remove = vi.spyOn(service, 'delete').mockResolvedValue(undefined);

    await expect(
      controller.delete(
        context,
        capability.providerId!,
        capability.connectionId,
        capability.id,
      ),
    ).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledWith(
      context,
      capability.providerId,
      capability.connectionId,
      capability.id,
    );
  });

  /** Vérifie les frontières d'accès obligatoires sur toute la ressource. */
  it('declares platform role and the integration-management permission', () => {
    const reflector = new Reflector();
    const permissions = reflector.get(
      PERMISSION_METADATA_KEY,
      CapabilitiesController,
    );
    const guards = Reflect.getMetadata('__guards__', CapabilitiesController) as
      unknown[] | undefined;

    expect(permissions).toContain(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE);
    expect(guards).toContain(PlatformRoleGuard);
  });
});
