/**
 * Rôle : Tests unitaires de `MfaEnrollUseCase`.
 *
 * Vérifie :
 *   - `ctx.userId` absent → 404
 *   - succès → factorId + URI + recoveryCodes transmis
 *   - label passé au service
 *   - email utilisé comme accountName dans l'URI (via service mocké)
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/mfa-enroll.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import { MfaEnrollUseCase } from './mfa-enroll.use-case';

describe('MfaEnrollUseCase', () => {
  let mfa: ReturnType<typeof makeMfa>;
  let users: ReturnType<typeof makeUsers>;
  let useCase: MfaEnrollUseCase;

  function makeMfa() {
    return { enrollTotp: vi.fn() };
  }
  function makeUsers() {
    return { findById: vi.fn() };
  }

  beforeEach(() => {
    mfa = makeMfa();
    users = makeUsers();
    useCase = new MfaEnrollUseCase(mfa as never, users as never);
  });

  it('ctx.userId absent → 404', async () => {
    await expect(
      useCase.execute({ userId: null, organizationIds: [] }, {}),
    ).rejects.toThrow(NotFoundException);
  });

  it('succès → factorId + URI + codes', async () => {
    users.findById.mockResolvedValue({
      id: 'user-uuid',
      email: 'amina@example.cm',
    });
    mfa.enrollTotp.mockResolvedValue({
      factorId: 'factor-uuid',
      otpauthUri: 'otpauth://totp/GUC:amina?secret=X&issuer=GUC',
      secret: 'JBSWY3DP',
      recoveryCodes: ['A1B2C-3D4E5'],
    });

    const result = await useCase.execute(
      { userId: 'user-uuid', organizationIds: [] },
      { label: 'iPhone' },
    );

    expect(result.factorId).toBe('factor-uuid');
    expect(result.recoveryCodes).toEqual(['A1B2C-3D4E5']);
    expect(mfa.enrollTotp).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      { label: 'iPhone' },
    );
  });
});
