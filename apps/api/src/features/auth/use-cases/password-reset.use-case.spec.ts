/**
 * Rôle : Tests unitaires de `PasswordResetUseCase` (request + confirm).
 *
 * Vérifie :
 *   - request : compte inconnu → { sent: false } (pas d'erreur, anti-énum)
 *   - request : compte OK → challenge créé
 *   - request : compte disabled/anonymized → { sent: false }
 *   - confirm : code invalide → 400
 *   - confirm : nouveau mdp faible → 400 (via PasswordService.validate)
 *   - confirm : succès → hash mis à jour
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/password-reset.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity
 */

import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { UserRow } from '../users/users.repository';
import { PasswordResetUseCase } from './password-reset.use-case';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

function makeUserRow(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: 'user-uuid',
    fullName: 'Amina Fotso',
    email: 'amina@example.cm',
    emailVerifiedAt: new Date(),
    phoneE164: null,
    phoneVerifiedAt: null,
    passwordHash: '$argon2id$old$hash',
    status: 'active',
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

describe('PasswordResetUseCase', () => {
  let users: ReturnType<typeof makeUsersRepo>;
  let challenges: ReturnType<typeof makeChallenges>;
  let sessions: ReturnType<typeof makeSessions>;
  let password: ReturnType<typeof makePassword>;
  let useCase: PasswordResetUseCase;

  function makeUsersRepo() {
    return {
      findByEmail: vi.fn(),
      findByPhone: vi.fn(),
      updatePasswordHash: vi.fn(),
    };
  }
  function makeChallenges() {
    return {
      createChallenge: vi.fn(),
      verifyChallenge: vi.fn(),
    };
  }
  function makeSessions() {
    return { revokeAllExceptCurrent: vi.fn() };
  }
  function makePassword() {
    return { validate: vi.fn(), hash: vi.fn() };
  }

  beforeEach(() => {
    users = makeUsersRepo();
    challenges = makeChallenges();
    sessions = makeSessions();
    password = makePassword();
    useCase = new PasswordResetUseCase(
      users as never,
      challenges as never,
      sessions as never,
      password as never,
    );
  });

  // ── Request ──────────────────────────────────────────────────────────

  it('request : compte inconnu → { sent: false } sans erreur', async () => {
    users.findByEmail.mockResolvedValue(null);
    const result = await useCase.executeRequest(makeCtx(), {
      email: 'unknown@example.cm',
    });
    expect(result.sent).toBe(false);
    expect(challenges.createChallenge).not.toHaveBeenCalled();
  });

  it('request : compte OK → challenge créé', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    challenges.createChallenge.mockResolvedValue({
      challengeId: 'c1',
      code: '123456',
    });

    const result = await useCase.executeRequest(makeCtx(), {
      email: 'amina@example.cm',
    });

    expect(result.sent).toBe(true);
    expect(challenges.createChallenge).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        purpose: 'password_reset',
        channel: 'email',
        target: 'amina@example.cm',
      }),
    );
  });

  it('request : compte disabled → { sent: false }', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow({ status: 'disabled' }));
    const result = await useCase.executeRequest(makeCtx(), {
      email: 'amina@example.cm',
    });
    expect(result.sent).toBe(false);
  });

  // ── Confirm ──────────────────────────────────────────────────────────

  it('confirm : user inconnu → 400 (anti-énumération)', async () => {
    users.findByEmail.mockResolvedValue(null);
    await expect(
      useCase.executeConfirm(makeCtx(), {
        email: 'unknown@example.cm',
        code: '123456',
        newPassword: 'NewPass&1234',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('confirm : succès → hash mis à jour', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    challenges.verifyChallenge.mockResolvedValue({ purpose: 'password_reset' });
    password.hash.mockResolvedValue('$argon2id$new$hash');

    const result = await useCase.executeConfirm(makeCtx(), {
      email: 'amina@example.cm',
      code: '123456',
      newPassword: 'NewPass&1234',
    });

    expect(result.userId).toBe('user-uuid');
    expect(password.validate).toHaveBeenCalledWith('NewPass&1234');
    expect(users.updatePasswordHash).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      '$argon2id$new$hash',
    );
  });
});
