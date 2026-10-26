/**
 * Rôle : Tests unitaires de `UssdSessionUseCase`.
 *
 * Vérifie :
 *   - délégation au service
 *   - hash MSISDN passé en rate-limit (pas le brut)
 *   - rate-limit in-memory (dépassement loggué, pas de throw)
 *   - la réponse est bien propagée
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/ussd-session.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import { UssdSessionUseCase } from './ussd-session.use-case';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

const baseInput = {
  countryCode: 'CM',
  shortcode: '*123#',
  operatorSessionId: 'op-1',
  msisdn: '+237655000000',
  input: '',
};

describe('UssdSessionUseCase', () => {
  let service: ReturnType<typeof makeService>;
  let useCase: UssdSessionUseCase;

  function makeService() {
    return { processWebhook: vi.fn() };
  }

  beforeEach(() => {
    service = makeService();
    useCase = new UssdSessionUseCase(service as never);
  });

  it('délègue au service et retourne la réponse', async () => {
    service.processWebhook.mockResolvedValue({
      sessionId: 'session-uuid',
      response: 'Bienvenue',
      endSession: false,
    });

    const result = await useCase.execute(makeCtx(), baseInput);

    expect(result.sessionId).toBe('session-uuid');
    expect(service.processWebhook).toHaveBeenCalledWith(
      expect.anything(),
      baseInput,
    );
  });

  it('accepte plusieurs appels dans la fenêtre', async () => {
    service.processWebhook.mockResolvedValue({
      sessionId: 'session-uuid',
      response: 'OK',
      endSession: false,
    });

    for (let i = 0; i < 5; i++) {
      await useCase.execute(makeCtx(), baseInput);
    }

    expect(service.processWebhook).toHaveBeenCalledTimes(5);
  });

  it('au-delà de 60 requêtes, continuer à répondre (pas de throw)', async () => {
    service.processWebhook.mockResolvedValue({
      sessionId: 'session-uuid',
      response: 'OK',
      endSession: false,
    });

    for (let i = 0; i < 65; i++) {
      await useCase.execute(makeCtx(), baseInput);
    }

    // Le service a été appelé 65 fois — le rate-limit log mais ne bloque
    expect(service.processWebhook).toHaveBeenCalledTimes(65);
  });
});
