/**
 * Tests du contrat du contrôleur fournisseur.
 *
 * Le contrôleur est construit avec le véritable service et dépôt, mais les
 * méthodes du service sont espionnées afin de vérifier le passage du contexte
 * et des DTO sans ouvrir de connexion à la base.
 */
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { TenantContextRunner } from '../../../database/tenant-context';
import {
  CreateProviderSchema,
  ListProvidersQuerySchema,
  UpdateProviderSchema,
} from './providers.dto';
import { ProvidersRepository, type ProviderRow } from './providers.repository';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import { ProvidersController } from './providers.controller';
import { ProvidersService } from './providers.service';

/** Fournisseur témoin complet, tel que retourné par l’API. */
const provider: ProviderRow = {
  id: '7d521471-34ae-43bf-8ccf-2ad0d8459084',
  code: 'tax_portal_cm',
  name: 'Tax Portal',
  kind: 'tax_administration',
  countryCodes: ['CM'],
  apiAvailability: 'unknown',
  docsUrl: null,
  portalUrl: null,
  evidenceNote: 'API availability is not known.',
  evidenceUrls: [],
  verifiedOn: '2026-01-15',
  shortSummary: null,
  description: null,
  logoUrl: null,
  coverUrl: null,
  contactEmail: null,
  contactUrl: null,
  isPublic: false,
  isFeatured: false,
  sortOrder: 0,
  createdAt: '2026-01-15T00:00:00.000000Z',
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

/** Construit le contrôleur avec un service réel dont les opérations sont mockées. */
function createController() {
  const runner = Object.create(
    TenantContextRunner.prototype,
  ) as TenantContextRunner;
  const repository = new ProvidersRepository(runner);
  const service = new ProvidersService(repository);

  return {
    controller: new ProvidersController(service),
    service,
  };
}

describe('ProvidersController', () => {
  /** Transmet contexte et filtres validés au service applicatif. */
  it('passes the authenticated context and query to the list service', async () => {
    const { controller, service } = createController();
    const query = ListProvidersQuerySchema.parse({ limit: '25', q: 'tax' });
    const page = { items: [provider], nextCursor: null };
    const list = vi.spyOn(service, 'list').mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(list).toHaveBeenCalledWith(context, query);
  });

  /** Transmet l’identifiant UUID de route et le contexte au service. */
  it('delegates provider detail lookup', async () => {
    const { controller, service } = createController();
    const findById = vi.spyOn(service, 'findById').mockResolvedValue(provider);

    await expect(controller.findById(context, provider.id)).resolves.toBe(
      provider,
    );
    expect(findById).toHaveBeenCalledWith(context, provider.id);
  });

  /** Transmet des corps validés pour la création et la modification. */
  it('delegates create and partial-update payloads', async () => {
    const { controller, service } = createController();
    const createDto = CreateProviderSchema.parse({
      code: 'tax_portal_cm',
      name: 'Tax Portal',
      kind: 'tax_administration',
      evidenceNote: 'API availability is not known.',
      verifiedOn: '2026-01-15',
    });
    const updateDto = UpdateProviderSchema.parse({ name: 'Updated portal' });
    const create = vi.spyOn(service, 'create').mockResolvedValue(provider);
    const update = vi.spyOn(service, 'update').mockResolvedValue(provider);

    await controller.create(context, createDto);
    await controller.update(context, provider.id, updateDto);

    expect(create).toHaveBeenCalledWith(context, createDto);
    expect(update).toHaveBeenCalledWith(context, provider.id, updateDto);
  });

  /** Attend la fin de la suppression pour propager les conflits FK au filtre Nest. */
  it('awaits deletion and propagates completion', async () => {
    const { controller, service } = createController();
    const remove = vi.spyOn(service, 'delete').mockResolvedValue(undefined);

    await expect(
      controller.delete(context, provider.id),
    ).resolves.toBeUndefined();
    expect(remove).toHaveBeenCalledWith(context, provider.id);
  });

  /** Vérifie la frontière rôle plateforme et permission seedée du contrôleur. */
  it('declares the platform role guard and integration-management permission', () => {
    const reflector = new Reflector();
    const permissions = reflector.get(
      PERMISSION_METADATA_KEY,
      ProvidersController,
    );
    const guards = Reflect.getMetadata('__guards__', ProvidersController) as
      unknown[] | undefined;

    expect(permissions).toContain(INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE);
    expect(guards).toContain(PlatformRoleGuard);
  });
});
