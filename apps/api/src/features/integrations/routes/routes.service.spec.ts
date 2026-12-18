/**
 * Vérifie les règles applicatives de portée et d’étape du service Routes.
 * Les tests simulent le dépôt et ne nécessitent ni SQL ni connexion réseau.
 */
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  CreateOrganizationIntegrationRouteSchema,
  CreatePlatformIntegrationRouteSchema,
  UpdateOrganizationIntegrationRouteSchema,
  UpdatePlatformIntegrationRouteSchema,
} from './routes.dto';
import {
  IntegrationRoutesRepository,
  type IntegrationRouteRow,
} from './routes.repository';
import { IntegrationRoutesService } from './routes.service';

/** Contexte plateforme issu de l’authentification. */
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

/** Organisation active issue de la session, non de la requête cliente. */
const organizationContext: RequestContext = {
  ...platformContext,
  organizationIds: ['c2b97f0b-9d99-485e-aac9-b6f4a61d52bb'],
  organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  permissions: new Set([INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE]),
};

/** Projection organisationnelle représentative du dépôt. */
const organizationRoute: IntegrationRouteRow = {
  id: '86f4a16d-f7df-48ef-a3a1-a62903ebda21',
  capabilityCode: 'payment.collect',
  routeScope: 'organization',
  countryCode: null,
  priority: 10,
  capabilityId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  fallbackKind: null,
  isEnabled: true,
};

/** Crée un service associé à des méthodes de dépôt espionnables. */
function createService() {
  const repository = {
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
  } as unknown as IntegrationRoutesRepository;

  return {
    service: new IntegrationRoutesService(repository),
    repository,
  };
}

describe('IntegrationRoutesService', () => {
  /** Passe l’organisation de session au dépôt, sans sélecteur client. */
  it('lie le tenant actif aux lectures organisationnelles', async () => {
    const { service, repository } = createService();
    const page = { rows: [organizationRoute], nextCursor: null };
    vi.mocked(repository.listOrganization).mockResolvedValue(page);

    await expect(
      service.listOrganization(organizationContext, { limit: 50 }),
    ).resolves.toEqual({ items: [organizationRoute], nextCursor: null });
    expect(repository.listOrganization).toHaveBeenCalledWith(
      organizationContext,
      organizationContext.organizationId,
      { limit: 50 },
    );
  });

  /** Interdit toute opération tenant lorsque le guard n’a pas établi la portée. */
  it('refuse les opérations organisationnelles sans contexte actif', async () => {
    const { service, repository } = createService();
    const contextWithoutOrganization = {
      ...organizationContext,
      organizationId: null,
    };

    await expect(
      service.listOrganization(contextWithoutOrganization, { limit: 50 }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.listOrganization).not.toHaveBeenCalled();
  });

  /** Empêche une route globale d’être enregistrée avec un code pays. */
  it('refuse une création plateforme dont la portée et le pays sont incohérents', async () => {
    const { service, repository } = createService();
    const dto = CreatePlatformIntegrationRouteSchema.parse({
      capabilityCode: organizationRoute.capabilityCode,
      priority: organizationRoute.priority,
      capabilityId: organizationRoute.capabilityId,
      routeScope: 'platform',
    });

    expect(() =>
      service.createPlatform(platformContext, {
        ...dto,
        countryCode: 'CM',
      }),
    ).toThrow(BadRequestException);
    expect(repository.createPlatform).not.toHaveBeenCalled();
  });

  /** Fusionne le patch avec l’état existant avant de vérifier l’étape résultante. */
  it('refuse un patch qui supprime la capacité sans définir de repli', async () => {
    const { service, repository } = createService();
    vi.mocked(repository.findOrganizationById).mockResolvedValue(
      organizationRoute,
    );
    const dto = UpdateOrganizationIntegrationRouteSchema.parse({
      capabilityId: null,
    });

    await expect(
      service.updateOrganization(
        organizationContext,
        organizationRoute.id,
        dto,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.updateOrganization).not.toHaveBeenCalled();
  });

  /** Empêche les mises à jour plateforme de changer l’état de portée invalide. */
  it('valide la portée plateforme résultante avant la mise à jour SQL', async () => {
    const { service, repository } = createService();
    const platformRoute = {
      ...organizationRoute,
      routeScope: 'country' as const,
      countryCode: 'CM',
    };
    vi.mocked(repository.findPlatformById).mockResolvedValue(platformRoute);
    const dto = UpdatePlatformIntegrationRouteSchema.parse({
      countryCode: null,
    });

    await expect(
      service.updatePlatform(platformContext, platformRoute.id, dto),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.updatePlatform).not.toHaveBeenCalled();
  });

  /** Transforme une absence de ligne en 404 non révélateur. */
  it('renvoie 404 pour une route absente', async () => {
    const { service, repository } = createService();
    vi.mocked(repository.findPlatformById).mockResolvedValue(null);

    await expect(
      service.findPlatformById(platformContext, organizationRoute.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  /** Vérifie que le DTO de création tenant n’admet que ses champs fonctionnels. */
  it('construit une route organisationnelle avec propriété déterminée par le service', async () => {
    const { service, repository } = createService();
    vi.mocked(repository.createOrganization).mockResolvedValue(
      organizationRoute,
    );
    const dto = CreateOrganizationIntegrationRouteSchema.parse({
      capabilityCode: organizationRoute.capabilityCode,
      priority: organizationRoute.priority,
      capabilityId: organizationRoute.capabilityId,
    });

    await expect(
      service.createOrganization(organizationContext, dto),
    ).resolves.toBe(organizationRoute);
    expect(repository.createOrganization).toHaveBeenCalledWith(
      organizationContext,
      organizationContext.organizationId,
      dto,
    );
    expect(dto).not.toHaveProperty('organizationId');
  });
});
