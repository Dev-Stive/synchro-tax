/**
 * Vérifie le contrat du contrôleur commun de réception des webhooks paiement.
 */
import { describe, expect, it, vi } from 'vitest';

import type { IntegrationSubscriptionLifecycleUseCase } from '../../features/integrations/subscriptions/subscriptions-lifecycle.use-case.js';
import { PaymentGatewayWebhookController } from './payment-gateway.webhook.controller.js';

describe('PaymentGatewayWebhookController', () => {
  it('transmet le fournisseur, le corps brut et les headers au cycle de vie', async () => {
    const lifecycle = {
      processWebhook: vi.fn().mockResolvedValue({
        duplicate: false,
        status: 'pending',
      }),
    } as unknown as IntegrationSubscriptionLifecycleUseCase;
    const controller = new PaymentGatewayWebhookController(lifecycle);
    const rawBody = Buffer.from('{"event":"payment.pending"}');

    await expect(
      controller.handle('notchpay', {
        rawBody,
        headers: { 'x-notch-signature': 'signature' },
      } as never),
    ).resolves.toEqual({
      received: true,
      duplicate: false,
      status: 'pending',
    });
    expect(lifecycle.processWebhook).toHaveBeenCalledWith('notchpay', rawBody, {
      'x-notch-signature': 'signature',
    });
  });
});
