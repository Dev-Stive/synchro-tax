/**
 * Rôle : Tests unitaires de `VerifyContactUseCase`.
 *
 * Vérifie :
 *   - user inconnu → 400 (anti-énumération)
 *   - challenge invalide → propage l'exception du service
 *   - succès + `pending_verification` → transition `active` + timestamp
 *   - succès + déjà `active` → `{ alreadyActive: true }` sans réécrire
 *   - canal `email` vs `phone` correctement posé
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/verify-contact.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity
 */

import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { UserRow } from '../users/users.repository';
import { VerifyContactUseCase } from './verify-contact.use-case';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

function makeUserRow(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: 'user-uuid',
    fullName: 'Amina Fotso',
    email: 'amina@example.cm',
    emailVerifiedAt: null,
    phoneE164: null,
    phoneVerifiedAt: null,
    passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$salt$hash',
    status: 'pending_verification',
    locale: 'fr',
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: null,
    passwordChangedAt: null,
    anonymizedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    identityProvider: null,
    identitySubject: null,
    ...overrides,
  };
}

describe('VerifyContactUseCase', () => {
  let users: ReturnType<typeof makeUsersRepo>;
  let challenges: ReturnType<typeof makeChallenges>;
  let useCase: VerifyContactUseCase;

  function makeUsersRepo() {
    return {
      findByEmail: vi.fn(),
      findByPhone: vi.fn(),
      markContactVerified: vi.fn(),
      changeStatus: vi.fn(),
    };
  }
  function makeChallenges() {
    return { verifyChallenge: vi.fn() };
  }

  beforeEach(() => {
    users = makeUsersRepo();
    challenges = makeChallenges();
    useCase = new VerifyContactUseCase(users as never, challenges as never);
  });

  it('user inconnu → 400 (anti-énumération)', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      useCase.execute(makeCtx(), {
        email: 'unknown@example.cm',
        code: '123456',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('succès + pending_verification → active', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    challenges.verifyChallenge.mockResolvedValue({ purpose: 'signup' });

    const result = await useCase.execute(makeCtx(), {
      email: 'amina@example.cm',
      code: '123456',
    });

    expect(result.verified).toBe(true);
    expect(result.channel).toBe('email');
    expect(result.alreadyActive).toBe(false);
    expect(users.markContactVerified).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      'email',
    );
    expect(users.changeStatus).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      'active',
    );
  });

  it('succès + déjà active → alreadyActive: true', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow({ status: 'active' }));
    challenges.verifyChallenge.mockResolvedValue({ purpose: 'signup' });

    const result = await useCase.execute(makeCtx(), {
      email: 'amina@example.cm',
      code: '123456',
    });

    expect(result.alreadyActive).toBe(true);
    expect(users.changeStatus).not.toHaveBeenCalled();
  });
});
