/**
 * Vérifie les routes HTTP, leur délégation et les protections de portée.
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
  CreateIntegrationSubscriptionSchema,
  ListOrganizationSubscriptionsQuerySchema,
  ListPlatformSubscriptionsQuerySchema,
  StartSubscriptionCheckoutSchema,
  UpdateIntegrationSubscriptionSchema,
} from './subscriptions.dto';
import { PlatformIntegrationSubscriptionsController } from './platform.controller';
import { SubscriptionsController } from './subscriptions.controller';
import { IntegrationSubscriptionsService } from './subscriptions.service';

const organizationId = 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb';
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
const organizationContext: RequestContext = {
  ...platformContext,
  organizationIds: [organizationId],
  organizationId,
  membershipId: '5ff79a56-0e22-4aeb-aac6-d6556e796cbc',
  permissions: new Set([INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE]),
};

/** Crée les contrôleurs avec un service simulé. */
function createControllers() {
  const mocks = {
    listOrganization: vi.fn(),
    findOrganizationById: vi.fn(),
    listPlatform: vi.fn(),
    findPlatformById: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    cancelOrganization: vi.fn(),
    startCheckoutOrganization: vi.fn(),
  };
  const service = mocks as unknown as IntegrationSubscriptionsService;
  return {
    organization: new SubscriptionsController(service),
    platform: new PlatformIntegrationSubscriptionsController(service),
    mocks,
  };
}

describe('SubscriptionsController', () => {
  /** Délègue la liste sans accepter de filtre organisation fourni par le client. */
  it('transmet au service les filtres tenant stricts et le contexte authentifié', async () => {
    const { organization, mocks } = createControllers();
    const query = ListOrganizationSubscriptionsQuerySchema.parse({
      limit: '20',
      status: 'active',
    });

    /** Les commandes ne peuvent transmettre ni tenant ni montant fournis par le client. */
    it('délègue la création et les mutations avec le contexte tenant', async () => {
      const { organization, mocks } = createControllers();
      const created = { id: 'be977535-5957-40ba-9f52-2b4d7f0a3ff3' };
      const createInput = CreateIntegrationSubscriptionSchema.parse({
        planId: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
      });
      const updateInput = UpdateIntegrationSubscriptionSchema.parse({
        planId: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
      });
      mocks.createOrganization.mockResolvedValue(created);
      mocks.updateOrganization.mockResolvedValue(created);
      mocks.cancelOrganization.mockResolvedValue(created);

      await expect(
        organization.create(organizationContext, createInput),
      ).resolves.toBe(created);
      await expect(
        organization.update(organizationContext, created.id, updateInput),
      ).resolves.toBe(created);
      await expect(
        organization.cancel(organizationContext, created.id),
      ).resolves.toBe(created);

      expect(mocks.createOrganization).toHaveBeenCalledWith(
        organizationContext,
        createInput,
      );
      expect(mocks.updateOrganization).toHaveBeenCalledWith(
        organizationContext,
        created.id,
        updateInput,
      );
      expect(mocks.cancelOrganization).toHaveBeenCalledWith(
        organizationContext,
        created.id,
      );
      expect(
        CreateIntegrationSubscriptionSchema.safeParse({
          planId: '7c093ade-b4de-4e31-a8d2-73ed7c76dadd',
          organizationId,
          amount: 1,
        }).success,
      ).toBe(false);
    });

    /** Checkout transmet la clé idempotente et les coordonnées validées au service. */
    it('délègue le checkout tenant avec sa clé d’idempotence', async () => {
      const { organization, mocks } = createControllers();
      const id = 'be977535-5957-40ba-9f52-2b4d7f0a3ff3';
      const input = StartSubscriptionCheckoutSchema.parse({
        paymentMethod: 'mobile_money',
        payerEmail: 'finance@example.cm',
      });
      const response = {
        subscription: { id },
        chargeId: 'charge-1',
        checkoutUrl: 'https://pay.example/1',
      };
      mocks.startCheckoutOrganization.mockResolvedValue(response);

      await expect(
        organization.startCheckout(
          organizationContext,
          id,
          'checkout-key-01',
          input,
        ),
      ).resolves.toBe(response);
      expect(mocks.startCheckoutOrganization).toHaveBeenCalledWith(
        organizationContext,
        id,
        input,
        'checkout-key-01',
      );
    });
    const page = { items: [], nextCursor: null };
    mocks.listOrganization.mockResolvedValue(page);

    await expect(organization.list(organizationContext, query)).resolves.toBe(
      page,
    );
    expect(mocks.listOrganization).toHaveBeenCalledWith(
      organizationContext,
      query,
    );
    expect(query).not.toHaveProperty('organizationId');
  });

  /** Les routes tenant exigent la session, l’appartenance et la permission métier. */
  it('protège la ressource organisationnelle avec ses guards et sa permission', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata(
      '__guards__',
      SubscriptionsController,
    ) as unknown[] | undefined;

    expect(guards).toEqual([SessionGuard, OrganizationGuard, PermissionsGuard]);
    expect(
      reflector.get(PERMISSION_METADATA_KEY, SubscriptionsController),
    ).toEqual([INTEGRATIONS_PERMISSIONS.ORGANIZATION_MANAGE]);
  });
});

describe('PlatformIntegrationSubscriptionsController', () => {
  /** Délègue les filtres plateformes, seuls à accepter organizationId. */
  it('transmet les filtres de la portée plateforme', async () => {
    const { platform, mocks } = createControllers();
    const query = ListPlatformSubscriptionsQuerySchema.parse({
      organizationId,
      status: 'active',
    });
    const page = { items: [], nextCursor: null };
    mocks.listPlatform.mockResolvedValue(page);

    await expect(platform.list(platformContext, query)).resolves.toBe(page);
    expect(mocks.listPlatform).toHaveBeenCalledWith(platformContext, query);
  });

  /** La lecture globale exige rôle plateforme et permission de gestion intégrations. */
  it('protège la ressource plateforme avec le guard et la permission dédiés', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata(
      '__guards__',
      PlatformIntegrationSubscriptionsController,
    ) as unknown[] | undefined;

    expect(guards).toContain(PlatformRoleGuard);
    expect(
      reflector.get(
        PERMISSION_METADATA_KEY,
        PlatformIntegrationSubscriptionsController,
      ),
    ).toEqual([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]);
  });
});
