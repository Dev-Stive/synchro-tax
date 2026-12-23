/**
 * Vérifie la délégation et les réponses 404 du service des événements entrants.
 */
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import { ListInboundEventsQuerySchema } from './inbound-events.dto';
import {
  InboundEventsRepository,
  type InboundEventRecord,
} from './inbound-events.repository';
import { InboundEventsService } from './inbound-events.service';

/** Contexte plateforme établi par les guards de session et de permission. */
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

/** Projection minimisée représentative renvoyée par le dépôt. */
const event: InboundEventRecord = {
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

/** Construit le service avec un dépôt simulé. */
function createService() {
  const mocks = {
    findById: vi.fn(),
    findForConnection: vi.fn(),
    list: vi.fn(),
    listForConnection: vi.fn(),
    connectionExists: vi.fn(),
  };
  const repository = { ...mocks } as unknown as InboundEventsRepository;

  return { service: new InboundEventsService(repository), mocks };
}

describe('InboundEventsService', () => {
  /** Convertit le résultat SQL en enveloppe publique dépourvue de payload. */
  it('retourne les événements et préserve le curseur de page', async () => {
    const { service, mocks } = createService();
    const page = { rows: [event], nextCursor: 'opaque-cursor' };
    const query = ListInboundEventsQuerySchema.parse({ limit: '20' });
    mocks.list.mockResolvedValue(page);

    await expect(service.list(context, query)).resolves.toEqual({
      items: [event],
      nextCursor: 'opaque-cursor',
    });
    expect(mocks.list).toHaveBeenCalledWith(context, query);
  });

  /** Traduit une absence d’événement en réponse 404. */
  it('renvoie 404 lorsqu’un événement est absent', async () => {
    const { service, mocks } = createService();
    mocks.findById.mockResolvedValue(null);

    await expect(service.findById(context, event.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mocks.findById).toHaveBeenCalledWith(context, event.id);
  });

  /** Conserve le parent lors de la consultation d’un événement imbriqué. */
  it('vérifie la connexion parent lors de la lecture détaillée', async () => {
    const { service, mocks } = createService();
    mocks.findForConnection.mockResolvedValue(event);

    await expect(
      service.findForConnection(context, event.connectionId, event.id),
    ).resolves.toBe(event);
    expect(mocks.findForConnection).toHaveBeenCalledWith(
      context,
      event.connectionId,
      event.id,
    );
  });

  /** Refuse les listes imbriquées si la connexion parent n’existe pas. */
  it('renvoie 404 avant toute liste si la connexion est absente', async () => {
    const { service, mocks } = createService();
    const query = ListInboundEventsQuerySchema.parse({});
    mocks.connectionExists.mockResolvedValue(false);

    await expect(
      service.listForConnection(context, event.connectionId, query),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mocks.listForConnection).not.toHaveBeenCalled();
  });
});
