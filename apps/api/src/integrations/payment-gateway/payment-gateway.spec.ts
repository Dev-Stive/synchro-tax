/**
 * Vérifie les contrats purs de normalisation et de signature des paiements.
 * Aucun test de cette suite n’effectue d’appel réseau.
 */
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  mapNotchPayPayment,
  mapPaymentWebhook,
  verifyNotchPaySignature,
} from './payment-gateway.mapper.js';
import {
  MtnMomoPaymentAdapter,
  OrangeMoneyPaymentAdapter,
} from './payment-gateway.client.js';
import type { IntegrationContext } from '../adapter.js';

describe('payment-gateway.mapper', () => {
  it('normalise une transaction confirmée sans conserver les champs bruts', () => {
    expect(
      mapNotchPayPayment({
        reference: 'GUC-ABCDEF0123456789ABCDEF0123456789',
        status: 'completed',
        amount: 12500,
        currency: 'xaf',
        authorization_url: 'https://pay.example/checkout',
        secret: 'must-not-be-returned',
      }),
    ).toEqual({
      reference: 'GUC-ABCDEF0123456789ABCDEF0123456789',
      status: 'succeeded',
      amount: '12500',
      currency: 'XAF',
      authorizationUrl: 'https://pay.example/checkout',
    });
  });

  describe.each([
    ['MTN MoMo', new MtnMomoPaymentAdapter()],
    ['Orange Money', new OrangeMoneyPaymentAdapter()],
  ])('%s payment placeholder', (_providerName, adapter) => {
    const context: IntegrationContext = {
      connection: {
        id: '80000000-0000-4000-8000-000000000002',
        code: 'unverified-payment-connection',
        environment: 'production',
        baseUrl: null,
        secretReference: null,
        accessConfirmed: true,
      },
      correlationId: 'a43b1d5e-7e56-4ba7-9c2e-79f8bd523456',
      capability: 'payment.collect',
      organizationId: 'c2b97f0b-9d99-485e-aac9-b6f4a61d52bb',
    };

    it('refuses collect and status without pretending the protocol is implemented', async () => {
      const collect = await adapter.collect({
        payload: { amount: '1000', currency: 'XAF' },
        context,
        signal: new AbortController().signal,
      });
      const status = await adapter.status({
        providerReference: 'merchant-reference',
        context: { ...context, capability: 'payment.status' },
        signal: new AbortController().signal,
      });

      expect(collect).toMatchObject({
        status: 'rejected',
        error: { code: 'provider_protocol_unverified' },
      });
      expect(status).toMatchObject({
        status: 'rejected',
        error: { code: 'provider_protocol_unverified' },
      });
      expect(adapter.verifySignature()).toBe(false);
    });
  });

  it('refuse les statuts inconnus au lieu de les convertir en succès', () => {
    expect(() =>
      mapNotchPayPayment({
        reference: 'merchant-reference',
        status: 'settled-but-unknown',
        amount: '12500',
        currency: 'XAF',
      }),
    ).toThrow('notchpay_status_unknown');
  });

  it('vérifie la signature webhook HMAC sur les octets bruts', () => {
    const rawBody = Buffer.from('{"event":"payment.complete"}');
    const secret = 'test-webhook-secret';
    const signature = createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    const invalidSignature = `${signature.slice(0, -1)}${
      signature.endsWith('0') ? '1' : '0'
    }`;

    expect(verifyNotchPaySignature(rawBody, signature, secret)).toBe(true);
    expect(verifyNotchPaySignature(rawBody, invalidSignature, secret)).toBe(
      false,
    );
  });

  it('refuse de traiter un webhook pour un protocole fournisseur non vérifié', () => {
    expect(() =>
      mapPaymentWebhook('mtn_momo_cm', {}, Buffer.from('{}')),
    ).toThrow('payment_webhook_protocol_unverified');
    expect(() =>
      mapPaymentWebhook('unknown-provider', {}, Buffer.from('{}')),
    ).toThrow('payment_webhook_provider_unsupported');
  });
});
