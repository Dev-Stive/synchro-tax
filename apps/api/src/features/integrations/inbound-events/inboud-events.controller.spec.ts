/**
 * Vérifie la délégation HTTP et les métadonnées de sécurité des webhooks entrants.
 */
import 'reflect-metadata';

import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import { PlatformRoleGuard } from '../../../common/guards/platform-role.guard';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import {
  ListConnectionInboundEventsQuerySchema,
  ListInboundEventsQuerySchema,
  type InboundEventResponse,
} from './inbound-events.dto';
import { InboundEventsController } from './inbound-events.controller';
import { InboundEventsService } from './inbound-events.service';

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

/** Projection minimisée retournée par le service simulé. */
const event: InboundEventResponse = {
  id: '9274',
  connectionId: '1d2b04c7-8fa9-4be3-a2d5-0d8c88ea118a',
  connectionCode: 'notchpay-production',
  connectionEnvironment: 'production',
  providerId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
  providerCode: 'notchpay',
  providerEventId: 'evt_01JH7D1KQ2M7',
  eventType: 'payment.succeeded',
  signatureVerified: true,
  receivedAt: '2026-12-16T21:16:54.550000Z',
  processedAt: null,
  processingStatus: 'pending',
};

/** Construit le contrôleur avec un service simulé. */
function createController() {
  const mocks = {
    list: vi.fn(),
    findById: vi.fn(),
    listForConnection: vi.fn(),
    findForConnection: vi.fn(),
  };
  const service = { ...mocks } as unknown as InboundEventsService;

  return { controller: new InboundEventsController(service), mocks };
}

describe('InboundEventsController', () => {
  /** Transmet contexte et filtres validés à l’index général des événements. */
  it('délègue la liste transversale au service plateforme', async () => {
    const { controller, mocks } = createController();
    const query = ListInboundEventsQuerySchema.parse({
      eventType: event.eventType,
      signatureVerified: 'true',
      limit: '10',
    });
    const page = { items: [event], nextCursor: null };
    mocks.list.mockResolvedValue(page);

    await expect(controller.list(context, query)).resolves.toBe(page);
    expect(mocks.list).toHaveBeenCalledWith(context, query);
  });

  /** Préserve le parent de connexion dans la recherche des événements. */
  it('transmet la connexion parent à la liste imbriquée', async () => {
    const { controller, mocks } = createController();
    const query = ListConnectionInboundEventsQuerySchema.parse({
      processingStatus: 'pending',
    });
    const page = { items: [event], nextCursor: null };
    mocks.listForConnection.mockResolvedValue(page);

    await expect(
      controller.listForConnection(context, event.connectionId, query),
    ).resolves.toBe(page);
    expect(mocks.listForConnection).toHaveBeenCalledWith(
      context,
      event.connectionId,
      query,
    );
  });

  /** Vérifie le rôle plateforme et la permission d’administration. */
  it('exige le guard plateforme et la permission de gestion', () => {
    const reflector = new Reflector();
    const guards = Reflect.getMetadata(
      '__guards__',
      InboundEventsController,
    ) as unknown[] | undefined;

    expect(guards).toContain(PlatformRoleGuard);
    expect(
      reflector.get(PERMISSION_METADATA_KEY, InboundEventsController),
    ).toEqual([INTEGRATIONS_PERMISSIONS.PLATFORM_MANAGE]);
  });
});
