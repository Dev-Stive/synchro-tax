/**
 * Vérifie la délégation HTTP et les métadonnées de sécurité des contrôleurs
 * de routes, sans démarrer de serveur ni accéder à une base de données.
 */
import 'reflect-metadata';

import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { OrganizationGuard } from '../../../common/guards/organization.guard';
import { PermissionsGuard } from '../../../common/guards/permissions.guard';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { SessionGuard } from '../../../common/guards/session.guard';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreateOrganizationIntegrationRouteSchema,
  CreatePlatformIntegrationRouteSchema,
  ListOrganizationIntegrationRoutesQuerySchema,
  ListPlatformIntegrationRoutesQuerySchema,
  type IntegrationRouteResponse,
} from './routes.dto';
import {
  OrganizationIntegrationRoutesController,
  PlatformIntegrationRoutesController,
} from './routes.controller';
import { IntegrationRoutesService } from './routes.service';

/** Contexte d’administrateur plateforme établi par les guards globaux. */
const platformContext: RequestContext = {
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

/** Contexte organisationnel actif établi par l’authentification. */
const organizationContext: RequestContext = {
  ...platformContext,
  organizationIds: ['c2b97f0b-9d99-485e-aac9-b6f4a61d52bb'],
  organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  permissions: new Set([INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE]),
};

/** Projection publique représentative renvoyée par le service. */
const route: IntegrationRouteResponse = {
  id: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  capabilityCode: 'payment.collect',
  routeScope: 'organization',
  countryCode: null,
  priority: 10,
  capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  fallbackKind: null,
  isEnabled: true,
};

/** Prépare les contrôleurs avec un service simulé. */
function createControllers() {
  const service = {
    listPlatform: vi.fn(),
    findPlatformById: vi.fn(),
    createPlatform: vi.fn(),
    updatePlatform: vi.fn(),
    deletePlatform: vi.fn(),
    listOrganization: vi.fn(),
    findOrganizationById: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    deleteOrganization: vi.fn(),
  } as unknown as IntegrationRoutesService;

  return {
    platform: new PlatformIntegrationRoutesController(service),
    organization: new OrganizationIntegrationRoutesController(service),
    service,
  };
}

describe('PlatformIntegrationRoutesController', () => {
  /** Transmet le contexte et les filtres validés au service plateforme. */
  it('délègue la liste plateforme avec le contexte authentifié', async () => {
    const { platform, service } = createControllers();
    const query = ListPlatformIntegrationRoutesQuerySchema.parse({
      limit: '25',
      routeScope: 'country',
      countryCode: 'CM',
    });
    const page = { items: [route], nextCursor: null };
    vi.mocked(service.listPlatform).mockResolvedValue(page);

    await expect(platform.list(platformContext, query)).resolves.toBe(page);
    expect(service.listPlatform).toHaveBeenCalledWith(platformContext, query);
  });

  /** Délègue le détail plateforme par UUID sans toucher au tenant. */
  it('délègue la lecture détaillée plateforme', async () => {
    const { platform, service } = createControllers();
    vi.mocked(service.findPlatformById).mockResolvedValue(route);

    await expect(platform.findById(platformContext, route.id)).resolves.toBe(
      route,
    );
    expect(service.findPlatformById).toHaveBeenCalledWith(
      platformContext,
      route.id,
    );
  });

  /** Envoie au service le corps strictement validé de création plateforme. */
  it('délègue la création plateforme avec ses champs de portée explicites', async () => {
    const { platform, service } = createControllers();
    const dto = CreatePlatformIntegrationRouteSchema.parse({
      capabilityCode: route.capabilityCode,
      priority: route.priority,
      capabilityId: route.capabilityId,
      routeScope: 'country',
      countryCode: 'CM',
    });
    vi.mocked(service.createPlatform).mockResolvedValue(route);

    await expect(platform.create(platformContext, dto)).resolves.toBe(route);
    expect(service.createPlatform).toHaveBeenCalledWith(platformContext, dto);
  });

  /** Vérifie le rôle plateforme et la permission dédiée sur la classe. */
  it('exige le guard plateforme et la permission de gestion', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata(
      '__guards__',
      PlatformIntegrationRoutesController,
    ) as unknown[] | undefined;

    expect(guards).toContain(PlatformRoleGuard);
    expect(
      reflector.get(
        PERMISSION_METADATA_KEY,
        PlatformIntegrationRoutesController,
      ),
    ).toEqual([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]);
  });
});

describe('OrganizationIntegrationRoutesController', () => {
  /** Délègue la liste organisationnelle sans accepter d’identifiant client. */
  it('délègue la liste à partir des filtres organisation stricts', async () => {
    const { organization, service } = createControllers();
    const query = ListOrganizationIntegrationRoutesQuerySchema.parse({
      limit: '30',
      capabilityCode: route.capabilityCode,
    });
    const page = { items: [route], nextCursor: null };
    vi.mocked(service.listOrganization).mockResolvedValue(page);

    await expect(organization.list(organizationContext, query)).resolves.toBe(
      page,
    );
    expect(service.listOrganization).toHaveBeenCalledWith(
      organizationContext,
      query,
    );
    expect(query).not.toHaveProperty('organizationId');
  });

  /** Assigne l’organisation depuis le contexte, jamais depuis le corps. */
  it('délègue la création tenant avec un DTO sans propriété client', async () => {
    const { organization, service } = createControllers();
    const dto = CreateOrganizationIntegrationRouteSchema.parse({
      capabilityCode: route.capabilityCode,
      priority: route.priority,
      capabilityId: route.capabilityId,
    });
    vi.mocked(service.createOrganization).mockResolvedValue(route);

    await expect(organization.create(organizationContext, dto)).resolves.toBe(
      route,
    );
    expect(service.createOrganization).toHaveBeenCalledWith(
      organizationContext,
      dto,
    );
    expect(dto).not.toHaveProperty('organizationId');
    expect(dto).not.toHaveProperty('routeScope');
  });

  /** Protège les opérations organisationnelles par session, membership et permission. */
  it('exige les guards de session, d’organisation et de permission', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata(
      '__guards__',
      OrganizationIntegrationRoutesController,
    ) as unknown[] | undefined;

    expect(guards).toEqual([SessionGuard, OrganizationGuard, PermissionsGuard]);
    expect(
      reflector.get(
        PERMISSION_METADATA_KEY,
        OrganizationIntegrationRoutesController,
      ),
    ).toEqual([INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE]);
  });
});
