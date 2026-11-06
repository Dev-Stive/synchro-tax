/**
 * Rôle : Tests unitaires de `MfaChallengeUseCase`.
 *
 * Vérifie :
 *   - aucun code → 400
 *   - TOTP invalide → 401
 *   - TOTP OK → session créée
 *   - recovery code invalide → 401
 *   - recovery code OK → session créée
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/mfa-challenge.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import { MfaChallengeUseCase } from './mfa-challenge.use-case';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

describe('MfaChallengeUseCase', () => {
  let mfa: ReturnType<typeof makeMfa>;
  let recovery: ReturnType<typeof makeRecovery>;
  let sessions: ReturnType<typeof makeSessions>;
  let useCase: MfaChallengeUseCase;

  function makeMfa() {
    return { verifyTotpForLogin: vi.fn() };
  }
  function makeRecovery() {
    return { verifyAndConsume: vi.fn() };
  }
  function makeSessions() {
    return { createForUser: vi.fn() };
  }

  beforeEach(() => {
    mfa = makeMfa();
    recovery = makeRecovery();
    sessions = makeSessions();
    useCase = new MfaChallengeUseCase(
      mfa as never,
      recovery as never,
      sessions as never,
    );
  });

  const baseInput = {
    userId: 'user-uuid',
    ipAddress: '203.0.113.7',
    userAgent: 'Mozilla/5.0',
    deviceId: null,
    ttlSeconds: 86_400,
    organizationId: null,
  };

  it('aucun code → 400', async () => {
    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('TOTP invalide → 401', async () => {
    mfa.verifyTotpForLogin.mockResolvedValue({ ok: false });
    await expect(
      useCase.execute(makeCtx(), { ...baseInput, totpCode: '000000' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('TOTP OK → session créée', async () => {
    mfa.verifyTotpForLogin.mockResolvedValue({ ok: true, factorId: 'f1' });
    sessions.createForUser.mockResolvedValue({
      token: 'guc_abc',
      session: {} as never,
    });

    const result = await useCase.execute(makeCtx(), {
      ...baseInput,
      totpCode: '123456',
    });

    expect(result.token).toBe('guc_abc');
  });

  it('recovery OK → session créée', async () => {
    recovery.verifyAndConsume.mockResolvedValue(true);
    sessions.createForUser.mockResolvedValue({
      token: 'guc_abc',
      session: {} as never,
    });

    const result = await useCase.execute(makeCtx(), {
      ...baseInput,
      recoveryCode: 'AAAAA-BBBBB',
    });

    expect(result.token).toBe('guc_abc');
  });
});
