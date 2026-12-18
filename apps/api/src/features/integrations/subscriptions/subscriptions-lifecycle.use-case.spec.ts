/**
 * Vérifie l’orchestration tenant du checkout et la preuve serveur des webhooks.
 */
import {
  BadGatewayException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator.js';
import type { AppConfiguration } from '../../../config/configuration.js';
import type { PaymentGatewayService } from '../../../integrations/payment-gateway/payment-gateway.service.js';
import { mapPaymentWebhook } from '../../../integrations/payment-gateway/payment-gateway.mapper.js';
import type {
  CreatedSubscriptionCharge,
  PaymentGatewayConfiguration,
  SubscriptionChargeWebhookContext,
} from './subscriptions-lifecycle.repository.js';
import type { IntegrationSubscriptionLifecycleRepository } from './subscriptions-lifecycle.repository.js';
import { IntegrationSubscriptionLifecycleUseCase } from './subscriptions-lifecycle.use-case.js';

const organizationId = 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb';
const userId = '4a7e4f29-70bf-4f70-ae40-b600a63c6177';
const subscriptionId = 'be977535-5957-40ba-9f52-2b4d7f0a3ff3';
const context: RequestContext = {
  userId,
  organizationIds: [organizationId],
  organizationId,
  permissions: new Set(['integrations.manage']),
  user: {
    id: userId,
    email: 'member@example.cm',
    phoneE164: '+237690000000',
    fullName: 'Membre GUC',
    locale: 'fr',
    status: 'active',
    avatarUrl: null,
  },
  sessionId: 'b6f4a1f7-8b2f-4bfe-bcc9-720fd186910b',
  membershipId: '5ff79a56-0e22-4aeb-aac6-d6556e796cbc',
  correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
  rateLimitPolicy: null,
};
const charge: CreatedSubscriptionCharge = {
  id: '934b29dc-316a-4654-83bb-9d499d8196dd',
  internalReference: 'GUC-ABCDEF0123456789ABCDEF0123456789',
  amount: '12500.00',
  currency: 'XAF',
  billingInterval: 'monthly',
  status: 'created',
  checkoutUrl: null,
};
const configuration: PaymentGatewayConfiguration = {
  providerCode: 'notchpay',
  integrationProviderId: '80000000-0000-4000-8000-000000000004',
  paymentProviderId: '80000000-0000-4000-8000-000000000001',
  connectionId: '80000000-0000-4000-8000-000000000002',
  connectionCode: 'notchpay_production',
  environment: 'production',
  baseUrl: 'https://api.notchpay.co',
  secretReference: 'vault://80000000-0000-4000-8000-000000000003',
};

/** Construit les dépendances explicites du cas d’utilisation. */
function createUseCase() {
  const repository = {
    create: vi.fn(),
    createPending: vi.fn(),
    updatePendingPlan: vi.fn(),
    cancel: vi.fn(),
    findReusableCheckout: vi.fn().mockResolvedValue(null),
    requiresPayment: vi.fn().mockResolvedValue(true),
    createCharge: vi.fn(),
    markChargePending: vi.fn(),
    markChargeFailed: vi.fn(),
    findChargeForWebhook: vi.fn(),
    processVerifiedWebhook: vi.fn(),
  } as unknown as IntegrationSubscriptionLifecycleRepository;
  const paymentGateway = {
    selectCollectionRoute: vi.fn().mockResolvedValue({
      providerId: configuration.integrationProviderId,
      providerCode: configuration.providerCode,
      connectionId: configuration.connectionId,
      connectionCode: configuration.connectionCode,
      environment: configuration.environment,
      baseUrl: configuration.baseUrl,
    }),
    collect: vi.fn(),
    verifyStatus: vi.fn(),
    verifyWebhook: vi.fn(),
    recordWebhookExchange: vi.fn().mockResolvedValue(undefined),
    mapWebhook: vi.fn((providerCode: string, body: unknown, rawBody: Buffer) =>
      mapPaymentWebhook(providerCode, body, rawBody),
    ),
  } as unknown as PaymentGatewayService;
  const config = {
    get: vi.fn().mockReturnValue('https://app.guc.cm'),
  } as unknown as ConfigService<AppConfiguration, true>;
  return {
    repository,
    paymentGateway,
    useCase: new IntegrationSubscriptionLifecycleUseCase(
      repository,
      paymentGateway,
      config,
    ),
  };
}

describe('IntegrationSubscriptionLifecycleUseCase', () => {
  /** Le checkout prend son prix et son fournisseur exclusivement en base. */
  it('crée un checkout au tarif serveur et enregistre la réponse distante', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    vi.spyOn(repository, 'createCharge').mockResolvedValue({
      charge,
      configuration,
    });
    vi.spyOn(paymentGateway, 'collect').mockResolvedValue({
      outcome: 'pending',
      providerReference: 'GUC-ABCDEF0123456789ABCDEF0123456789',
      metadata: { checkoutUrl: 'https://pay.notchpay.co/checkout/opaque' },
      attempts: [],
      correlationId: context.correlationId,
    });
    vi.spyOn(repository, 'markChargePending').mockResolvedValue(true);

    await expect(
      useCase.startCheckout(
        context,
        subscriptionId,
        { paymentMethod: 'mobile_money' },
        'checkout-key-01',
      ),
    ).resolves.toEqual({
      chargeId: charge.id,
      checkoutUrl: 'https://pay.notchpay.co/checkout/opaque',
    });

    const collectInput = vi.mocked(paymentGateway.collect).mock.calls[0]?.[0];
    expect(collectInput?.payload).toMatchObject({
      amount: '12500.00',
      currency: 'XAF',
      email: 'member@example.cm',
      phone: '+237690000000',
    });
    expect(collectInput?.payload).not.toHaveProperty('organizationId');
    expect(repository.markChargePending).toHaveBeenCalledWith(
      context,
      organizationId,
      charge.id,
      charge.internalReference,
      'https://pay.notchpay.co/checkout/opaque',
    );
  });

  /** Les réponses non en attente ne retournent jamais une URL de succès. */
  it('marque en échec et refuse une réponse fournisseur rejetée', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    vi.spyOn(repository, 'createCharge').mockResolvedValue({
      charge,
      configuration,
    });
    vi.spyOn(paymentGateway, 'collect').mockResolvedValue({
      outcome: 'failed',
      attempts: [
        {
          routeStep: 1,
          providerCode: configuration.providerCode,
          providerId: configuration.integrationProviderId,
          connectionId: configuration.connectionId,
          mode: 'live',
          durationMs: 1,
          status: 'rejected',
          attempts: 1,
          error: 'provider_rejected',
        },
      ],
      correlationId: context.correlationId,
    });
    vi.spyOn(repository, 'markChargeFailed').mockResolvedValue();

    await expect(
      useCase.startCheckout(
        context,
        subscriptionId,
        { paymentMethod: 'mobile_money' },
        'checkout-key-02',
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(repository.markChargeFailed).toHaveBeenCalledWith(
      context,
      organizationId,
      charge.id,
      'provider_rejected',
    );
  });

  /** Un paiement confirmé exige une signature et une réponse de statut concordante. */
  it('vérifie la signature et le statut distant avant activation', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    const webhookCharge: SubscriptionChargeWebhookContext = {
      chargeId: charge.id,
      organizationId,
      subscriptionId,
      paymentProviderId: configuration.paymentProviderId,
      internalReference: charge.internalReference,
      providerReference: charge.internalReference,
      amount: charge.amount,
      currency: charge.currency,
      chargeStatus: 'pending',
      subscriptionStatus: 'pending',
      connectionId: configuration.connectionId,
      connectionCode: configuration.connectionCode,
      providerCode: configuration.providerCode,
      environment: configuration.environment,
      baseUrl: configuration.baseUrl,
      secretReference: configuration.secretReference,
      accessConfirmed: true,
    };
    vi.spyOn(repository, 'findChargeForWebhook').mockResolvedValue(
      webhookCharge,
    );
    vi.spyOn(paymentGateway, 'verifyWebhook').mockResolvedValue(true);
    vi.spyOn(paymentGateway, 'verifyStatus').mockResolvedValue({
      outcome: 'confirmed',
      providerReference: charge.internalReference,
      metadata: {
        providerStatus: 'succeeded',
        amount: charge.amount,
        currency: charge.currency,
      },
      attempts: [],
      correlationId: context.correlationId,
    });
    vi.spyOn(repository, 'processVerifiedWebhook').mockResolvedValue({
      duplicate: false,
      status: 'succeeded',
    });
    const rawBody = Buffer.from(
      JSON.stringify({
        id: 'evt-1',
        event: 'payment.complete',
        data: {
          reference: charge.internalReference,
          status: 'completed',
          amount: '12500.00',
          currency: 'XAF',
        },
      }),
    );

    await expect(
      useCase.processWebhook('notchpay', rawBody, {
        'x-notch-signature': 'a'.repeat(64),
      }),
    ).resolves.toEqual({ duplicate: false, status: 'succeeded' });
    expect(repository.processVerifiedWebhook).toHaveBeenCalledWith(
      webhookCharge,
      expect.objectContaining({ eventId: 'evt-1' }),
      'succeeded',
    );
  });

  /** La notification seule ne peut jamais activer une souscription. */
  it('refuse un webhook dont la signature n’est pas valide', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    vi.spyOn(repository, 'findChargeForWebhook').mockResolvedValue({
      chargeId: charge.id,
      organizationId,
      subscriptionId,
      paymentProviderId: configuration.paymentProviderId,
      internalReference: charge.internalReference,
      providerReference: charge.internalReference,
      amount: charge.amount,
      currency: charge.currency,
      chargeStatus: 'pending',
      subscriptionStatus: 'pending',
      connectionId: configuration.connectionId,
      connectionCode: configuration.connectionCode,
      providerCode: configuration.providerCode,
      environment: configuration.environment,
      baseUrl: configuration.baseUrl,
      secretReference: configuration.secretReference,
      accessConfirmed: true,
    });
    vi.spyOn(paymentGateway, 'verifyWebhook').mockResolvedValue(false);
    const rawBody = Buffer.from(
      JSON.stringify({
        event: 'payment.complete',
        data: {
          reference: charge.internalReference,
          status: 'completed',
          amount: charge.amount,
          currency: 'XAF',
        },
      }),
    );

    await expect(
      useCase.processWebhook('notchpay', rawBody, {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(paymentGateway.verifyStatus).not.toHaveBeenCalled();
    expect(repository.processVerifiedWebhook).not.toHaveBeenCalled();
  });

  /** Les réponses de statut incomplètes sont retentables, jamais un succès. */
  it('refuse une réponse de statut distante incomplète', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    vi.spyOn(repository, 'findChargeForWebhook').mockResolvedValue({
      chargeId: charge.id,
      organizationId,
      subscriptionId,
      paymentProviderId: configuration.paymentProviderId,
      internalReference: charge.internalReference,
      providerReference: charge.internalReference,
      amount: charge.amount,
      currency: charge.currency,
      chargeStatus: 'pending',
      subscriptionStatus: 'pending',
      connectionId: configuration.connectionId,
      connectionCode: configuration.connectionCode,
      providerCode: configuration.providerCode,
      environment: configuration.environment,
      baseUrl: configuration.baseUrl,
      secretReference: configuration.secretReference,
      accessConfirmed: true,
    });
    vi.spyOn(paymentGateway, 'verifyWebhook').mockResolvedValue(true);
    vi.spyOn(paymentGateway, 'verifyStatus').mockResolvedValue({
      outcome: 'failed',
      attempts: [],
      correlationId: context.correlationId,
    });
    const rawBody = Buffer.from(
      JSON.stringify({
        event: 'payment.complete',
        data: {
          reference: charge.internalReference,
          status: 'completed',
          amount: charge.amount,
          currency: 'XAF',
        },
      }),
    );

    await expect(
      useCase.processWebhook('notchpay', rawBody, {
        'x-notch-signature': 'a'.repeat(64),
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.processVerifiedWebhook).not.toHaveBeenCalled();
  });

  /** Un statut distant négatif est une preuve métier, pas une erreur réseau. */
  it('traite un statut distant négatif même si l’issue du routage est failed', async () => {
    const { repository, paymentGateway, useCase } = createUseCase();
    const webhookCharge: SubscriptionChargeWebhookContext = {
      chargeId: charge.id,
      organizationId,
      subscriptionId,
      paymentProviderId: configuration.paymentProviderId,
      internalReference: charge.internalReference,
      providerReference: charge.internalReference,
      amount: charge.amount,
      currency: charge.currency,
      chargeStatus: 'pending',
      subscriptionStatus: 'pending',
      connectionId: configuration.connectionId,
      connectionCode: configuration.connectionCode,
      providerCode: configuration.providerCode,
      environment: configuration.environment,
      baseUrl: configuration.baseUrl,
      secretReference: configuration.secretReference,
      accessConfirmed: true,
    };
    vi.spyOn(repository, 'findChargeForWebhook').mockResolvedValue(
      webhookCharge,
    );
    vi.spyOn(paymentGateway, 'verifyWebhook').mockResolvedValue(true);
    vi.spyOn(paymentGateway, 'verifyStatus').mockResolvedValue({
      outcome: 'failed',
      providerReference: charge.internalReference,
      metadata: {
        providerStatus: 'failed',
        amount: charge.amount,
        currency: charge.currency,
      },
      attempts: [],
      correlationId: context.correlationId,
    });
    vi.spyOn(repository, 'processVerifiedWebhook').mockResolvedValue({
      duplicate: false,
      status: 'failed',
    });
    const rawBody = Buffer.from(
      JSON.stringify({
        event: 'payment.failed',
        data: {
          reference: charge.internalReference,
          status: 'failed',
          amount: charge.amount,
          currency: 'XAF',
        },
      }),
    );

    await expect(
      useCase.processWebhook('notchpay', rawBody, {
        'x-notch-signature': 'a'.repeat(64),
      }),
    ).resolves.toEqual({ duplicate: false, status: 'failed' });
    expect(repository.processVerifiedWebhook).toHaveBeenCalledWith(
      webhookCharge,
      expect.objectContaining({ eventType: 'payment.failed' }),
      'failed',
    );
  });
});
