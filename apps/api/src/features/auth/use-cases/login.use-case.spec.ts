/**
 * Rôle : Tests unitaires de `LoginUseCase`. Tous les repositories et
 * services externes mockés — aucune connexion DB.
 *
 * Vérifie :
 *   - email inconnu → 401 (anti-énumération, même code que mdp faux)
 *   - mdp faux → 401 + incrément `failedLoginCount`
 *   - 5ᵉ échec → 403 `auth.user_locked` + `lockedUntil` posé
 *   - compte `disabled` → 403 `auth.user_disabled`
 *   - TOTP enrôlé + pas de mfaCode → 401 `auth.mfa_required`
 *   - TOTP enrôlé + mfaCode faux → 401 `auth.mfa_invalid`
 *   - TOTP enrôlé + mfaCode OK → session créée
 *   - succès → reset compteur, `touch_last_login`, rehash si besoin
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/login.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */

import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { UserRow } from '../users/users.repository';
import { LoginUseCase } from './login.use-case';

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

function makeUserRow(overrides: Partial<UserRow> = {}): UserRow {
  return {
    id: 'user-uuid',
    fullName: 'Amina Fotso',
    email: 'amina@example.cm',
    emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
    phoneE164: '+237655000000',
    phoneVerifiedAt: new Date('2026-01-01T00:00:00Z'),
    passwordHash: '$argon2id$v=19$m=19456,t=2,p=1$salt$hash',
    status: 'active',
    locale: 'fr',
    failedLoginCount: 0,
    lockedUntil: null,
    lastLoginAt: null,
    passwordChangedAt: null,
    anonymizedAt: null,
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2026-06-01T00:00:00Z'),
    identityProvider: null,
    identitySubject: null,
    ...overrides,
  };
}

describe('LoginUseCase', () => {
  let users: ReturnType<typeof makeUsersRepo>;
  let sessions: ReturnType<typeof makeSessions>;
  let mfa: ReturnType<typeof makeMfa>;
  let password: ReturnType<typeof makePassword>;
  let useCase: LoginUseCase;

  function makeUsersRepo() {
    return {
      findByEmail: vi.fn(),
      findByPhone: vi.fn(),
      recordFailedLogin: vi.fn(),
      resetFailedLogin: vi.fn(),
      touchLastLogin: vi.fn(),
      updatePasswordHash: vi.fn(),
    };
  }
  function makeSessions() {
    return { createForUser: vi.fn() };
  }
  function makeMfa() {
    return {
      findConfirmedTotpForUser: vi.fn(),
      verifyTotpForLogin: vi.fn(),
    };
  }
  function makePassword() {
    return {
      verify: vi.fn(),
      hash: vi.fn(),
      needsRehash: vi.fn(),
    };
  }

  beforeEach(() => {
    users = makeUsersRepo();
    sessions = makeSessions();
    mfa = makeMfa();
    password = makePassword();
    useCase = new LoginUseCase(
      users as never,
      sessions as never,
      mfa as never,
      password as never,
    );
  });

  const baseInput = {
    email: 'amina@example.cm',
    password: 'CorrectHorseBattery&123',
    ipAddress: '203.0.113.7',
    userAgent: 'Mozilla/5.0',
    deviceId: null,
    ttlSeconds: 86_400,
  };

  it('email inconnu → 401 (anti-énumération)', async () => {
    users.findByEmail.mockResolvedValue(null);
    password.verify.mockResolvedValue(false);

    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      UnauthorizedException,
    );

    // On a bien simulé un verify() pour le timing
    expect(password.verify).toHaveBeenCalled();
  });

  it('mot de passe faux → 401 + incrément failedLoginCount', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(false);
    users.recordFailedLogin.mockResolvedValue(
      makeUserRow({ status: 'active', failedLoginCount: 1 }),
    );

    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(users.recordFailedLogin).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      5,
      900,
    );
  });

  it('5ᵉ échec → 403 auth.user_locked', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(false);
    users.recordFailedLogin.mockResolvedValue(
      makeUserRow({
        status: 'locked',
        lockedUntil: new Date(Date.now() + 900_000),
      }),
    );

    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('compte disabled → 403 auth.user_disabled', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow({ status: 'disabled' }));

    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('TOTP enrôlé + mfaCode absent → 401 auth.mfa_required', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(true);
    mfa.findConfirmedTotpForUser.mockResolvedValue({
      id: 'mfa-uuid',
      secretReference: 'SECRET',
    });

    await expect(useCase.execute(makeCtx(), baseInput)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('TOTP enrôlé + mfaCode faux → 401 auth.mfa_invalid', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(true);
    mfa.findConfirmedTotpForUser.mockResolvedValue({
      id: 'mfa-uuid',
      secretReference: 'SECRET',
    });
    mfa.verifyTotpForLogin.mockResolvedValue({ ok: false });

    await expect(
      useCase.execute(makeCtx(), { ...baseInput, mfaCode: '000000' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('TOTP OK → session créée + reset compteur + touch_last_login', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(true);
    mfa.findConfirmedTotpForUser.mockResolvedValue({
      id: 'mfa-uuid',
      secretReference: 'SECRET',
    });
    mfa.verifyTotpForLogin.mockResolvedValue({
      ok: true,
      factorId: 'mfa-uuid',
    });
    password.needsRehash.mockReturnValue(false);
    sessions.createForUser.mockResolvedValue({
      token: 'guc_abc',
      session: {
        id: 'session-uuid',
        ipAddress: '203.0.113.7',
        userAgent: 'Mozilla/5.0',
        createdAt: '2026-06-01T10:00:00.000Z',
        lastSeenAt: '2026-06-01T10:00:00.000Z',
        expiresAt: '2026-06-02T10:00:00.000Z',
        revokedAt: null,
        revocationReason: null,
        deviceId: null,
        isCurrent: true,
      },
    });

    const result = await useCase.execute(makeCtx(), {
      ...baseInput,
      mfaCode: '123456',
    });

    expect(result.kind).toBe('session');
    expect(users.resetFailedLogin).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
    );
    expect(users.touchLastLogin).toHaveBeenCalled();
    expect(sessions.createForUser).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-uuid' }),
      expect.objectContaining({ userId: 'user-uuid' }),
    );
  });

  it('rehash silencieux si needsRehash()', async () => {
    users.findByEmail.mockResolvedValue(makeUserRow());
    password.verify.mockResolvedValue(true);
    mfa.findConfirmedTotpForUser.mockResolvedValue(null);
    password.needsRehash.mockReturnValue(true);
    password.hash.mockResolvedValue('$argon2id$new$hash');
    sessions.createForUser.mockResolvedValue({
      token: 'guc_abc',
      session: {} as never,
    });

    await useCase.execute(makeCtx(), baseInput);

    expect(password.hash).toHaveBeenCalledWith(baseInput.password);
    expect(users.updatePasswordHash).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      '$argon2id$new$hash',
    );
  });
});
