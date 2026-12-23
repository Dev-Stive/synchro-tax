/**
 * Vérifie la délégation HTTP et les métadonnées de sécurité des échanges.
 */
import 'reflect-metadata';

import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  ListConnectionExchangesQuerySchema,
  ListExchangesQuerySchema,
  type ExchangeResponse,
} from './exchanges.dto';
import { ExchangesController } from './exchanges.controller';
import { ExchangesService } from './exchanges.service';

/** Contexte plateforme établi par l’authentification et les guards globaux. */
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

/** Projection publique d’échange utilisée comme réponse du service simulé. */
const exchange: ExchangeResponse = {
  id: '1842',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  direction: 'outbound',
  operation: 'payment.collect',
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  relatedObjectType: 'payment_attempt',
  relatedObjectId: '469e5527-99b3-4fea-88a0-368a83d00d80',
  capabilityCode: 'payment.collect',
  routeStep: 1,
  attemptNo: 1,
  httpStatus: 200,
  errorCode: null,
  durationMs: 385,
  occurredAt: '2026-12-16T21:16:54.550000Z',
};

/** Construit le contrôleur avec un service simulé. */
function createController() {
  const mocks = {
    list: vi.fn(),
    findById: vi.fn(),
    listForConnection: vi.fn(),
    findForConnection: vi.fn(),
  };
  const service = { ...mocks } as unknown as ExchangesService;

  return { controller: new ExchangesController(service), mocks };
}

describe('ExchangesController', () => {
  /** Transmet le contexte et les filtres validés à l’index transversal. */
  it('délègue la liste transversale au service plateforme', async () => {
    const { controller, mocks } = createController();
    const query = ListExchangesQuerySchema.parse({
      connectionId: exchange.connectionId,
      direction: 'outbound',
      limit: '10',
    });
    const page = { items: [exchange], nextCursor: null };
    mocks.list.mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(mocks.list).toHaveBeenCalledWith(context, query);
  });

  /** Préserve le parent de connexion sur les lectures imbriquées. */
  it('transmet la connexion parent lors de la lecture de ses échanges', async () => {
    const { controller, mocks } = createController();
    const query = ListConnectionExchangesQuerySchema.parse({ limit: '12' });
    const page = { items: [exchange], nextCursor: null };
    mocks.listForConnection.mockResolvedValue(page);

    await expect(
      controller.listForConnection(context, exchange.connectionId!, query),
    ).resolves.toBe(page);
    expect(mocks.listForConnection).toHaveBeenCalledWith(
      context,
      exchange.connectionId,
      query,
    );
  });

  /** Vérifie le rôle plateforme et la permission d’administration. */
  it('exige le guard plateforme et la permission de gestion', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata('__guards__', ExchangesController) as
      unknown[] | undefined;

    expect(guards).toContain(PlatformRoleGuard);
    expect(reflector.get(PERMISSION_METADATA_KEY, ExchangesController)).toEqual(
      [INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE],
    );
  });
});
