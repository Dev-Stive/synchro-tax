/**
 * Vérifie la délégation et les réponses 404 du service de consultation.
 */
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { INTEGRATIONS_PERMISSIONS } from '../integrations.permissions';
import { ListExchangesQuerySchema } from './exchanges.dto';
import {
  ExchangesRepository,
  type ExchangeRecord,
} from './exchanges.repository';
import { ExchangesService } from './exchanges.service';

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

/** Projection non sensible représentative renvoyée par le dépôt. */
const exchange: ExchangeRecord = {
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

/** Construit le service avec des méthodes de dépôt espionnables. */
function createService() {
  const mocks = {
    findById: vi.fn(),
    findForConnection: vi.fn(),
    list: vi.fn(),
    listForConnection: vi.fn(),
    connectionExists: vi.fn(),
  };
  const repository = { ...mocks } as unknown as ExchangesRepository;

  return { service: new ExchangesService(repository), mocks };
}

describe('ExchangesService', () => {
  /** Convertit les lignes internes en enveloppe publique paginée. */
  it('retourne la page du dépôt avec le curseur de continuation', async () => {
    const { service, mocks } = createService();
    const page = { rows: [exchange], nextCursor: 'opaque-cursor' };
    const query = ListExchangesQuerySchema.parse({ limit: '25' });
    mocks.list.mockResolvedValue(page);

    await expect(service.list(context, query)).resolves.toEqual({
      items: [exchange],
      nextCursor: 'opaque-cursor',
    });
    expect(mocks.list).toHaveBeenCalledWith(context, query);
  });

  /** Traduit l’absence d’une ligne en réponse 404. */
  it('renvoie 404 lorsqu’un échange est absent', async () => {
    const { service, mocks } = createService();
    mocks.findById.mockResolvedValue(null);

    await expect(service.findById(context, exchange.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(mocks.findById).toHaveBeenCalledWith(context, exchange.id);
  });

  /** Conserve le parent lors de la lecture des échanges imbriqués. */
  it('vérifie la connexion parent lors de la lecture détaillée', async () => {
    const { service, mocks } = createService();
    mocks.findForConnection.mockResolvedValue(exchange);

    await expect(
      service.findForConnection(context, exchange.connectionId!, exchange.id),
    ).resolves.toBe(exchange);
    expect(mocks.findForConnection).toHaveBeenCalledWith(
      context,
      exchange.connectionId,
      exchange.id,
    );
  });

  /** Refuse les listes imbriquées si la connexion parent n’existe pas. */
  it('renvoie 404 avant toute liste si la connexion est absente', async () => {
    const { service, mocks } = createService();
    const query = ListExchangesQuerySchema.parse({});
    mocks.connectionExists.mockResolvedValue(false);

    await expect(
      service.listForConnection(context, exchange.connectionId!, query),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mocks.listForConnection).not.toHaveBeenCalled();
  });
});
