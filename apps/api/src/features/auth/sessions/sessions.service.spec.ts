/**
 * Rôle : Tests unitaires de `SessionsService`. Repository mocké,
 * `SessionTokenService` mocké — aucune connexion DB, aucun réseau.
 *
 * Vérifie :
 *   - marquage `isCurrent` (session courante uniquement)
 *   - refus 404 si session introuvable
 *   - refus 400 si `revokeAllExceptCurrent` sans `currentSessionId`
 *   - création : token + session retournés, `tokenHash` jamais exposé
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/sessions/sessions.service.ts`
 *   - `apps/api/src/auth/session-token.service.ts` (mocké)
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity
 */

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { SessionRow } from './sessions.repository';
import { SessionsService } from './sessions.service';

/** Contexte tenant minimal. */
function makeCtx(): TenantContext {
  return { userId: 'user-uuid', organizationIds: [] };
}

/** Ligne `user_sessions` par défaut — surchargée par test. */
function makeSession(overrides: Partial<SessionRow> = {}): SessionRow {
  return {
    id: 'session-uuid',
    ipAddress: '203.0.113.7',
    userAgent: 'Mozilla/5.0',
    createdAt: new Date('2026-06-01T10:00:00Z'),
    lastSeenAt: new Date('2026-06-02T10:00:00Z'),
    expiresAt: new Date('2026-07-01T10:00:00Z'),
    revokedAt: null,
    revocationReason: null,
    deviceId: null,
    ...overrides,
  };
}

describe('SessionsService', () => {
  let repo: ReturnType<typeof makeRepo>;
  let tokenService: ReturnType<typeof makeTokenService>;
  let service: SessionsService;

  function makeRepo() {
    return {
      listForUser: vi.fn(),
      findByIdForUser: vi.fn(),
      create: vi.fn(),
      revoke: vi.fn(),
      revokeAllExcept: vi.fn(),
      deleteExpired: vi.fn(),
    };
  }

  function makeTokenService() {
    return {
      generate: vi.fn(),
      hash: vi.fn(),
      verifyFormat: vi.fn(),
    };
  }

  beforeEach(() => {
    repo = makeRepo();
    tokenService = makeTokenService();
    service = new SessionsService(repo as never, tokenService as never);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // listForUser
  // ══════════════════════════════════════════════════════════════════════════

  describe('listForUser', () => {
    it('marque la session courante avec isCurrent=true', async () => {
      repo.listForUser.mockResolvedValue([
        makeSession({ id: 'session-uuid' }),
        makeSession({ id: 'other-session' }),
      ]);

      const result = await service.listForUser(
        makeCtx(),
        'user-uuid',
        { includeRevoked: false },
        'session-uuid',
      );

      expect(result).toHaveLength(2);
      expect(result[0].isCurrent).toBe(true);
      expect(result[1].isCurrent).toBe(false);
    });

    it('ne marque aucune session si currentSessionId est null', async () => {
      repo.listForUser.mockResolvedValue([makeSession()]);

      const result = await service.listForUser(
        makeCtx(),
        'user-uuid',
        { includeRevoked: false },
        null,
      );

      expect(result[0].isCurrent).toBe(false);
    });

    it('transmet includeRevoked au repository', async () => {
      repo.listForUser.mockResolvedValue([]);

      await service.listForUser(
        makeCtx(),
        'user-uuid',
        { includeRevoked: true },
        null,
      );

      expect(repo.listForUser).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
        true,
      );
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // revokeSession
  // ══════════════════════════════════════════════════════════════════════════

  describe('revokeSession', () => {
    it("révoque et retourne l'état mis à jour", async () => {
      repo.revoke.mockResolvedValue(
        makeSession({
          revokedAt: new Date(),
          revocationReason: 'user_logout',
        }),
      );

      const result = await service.revokeSession(
        makeCtx(),
        'user-uuid',
        'session-uuid',
        { reason: 'user_logout' },
        'other-session',
      );

      expect(repo.revoke).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
        'session-uuid',
        'user_logout',
      );
      expect(result.revokedAt).not.toBeNull();
    });

    it('lève NotFoundException si la session est introuvable', async () => {
      repo.revoke.mockResolvedValue(null);

      await expect(
        service.revokeSession(makeCtx(), 'user-uuid', 'session-x', {}, null),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // revokeAllExceptCurrent
  // ══════════════════════════════════════════════════════════════════════════

  describe('revokeAllExceptCurrent', () => {
    it('révoque toutes les autres sessions', async () => {
      repo.revokeAllExcept.mockResolvedValue(3);

      const result = await service.revokeAllExceptCurrent(
        makeCtx(),
        'user-uuid',
        'current-session',
        {},
      );

      expect(result.revoked).toBe(3);
      expect(repo.revokeAllExcept).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
        'current-session',
        null,
      );
    });

    it('lève BadRequestException si currentSessionId est null', async () => {
      await expect(
        service.revokeAllExceptCurrent(makeCtx(), 'user-uuid', null, {}),
      ).rejects.toThrow(BadRequestException);

      expect(repo.revokeAllExcept).not.toHaveBeenCalled();
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // createForUser
  // ══════════════════════════════════════════════════════════════════════════

  describe('createForUser', () => {
    it('génère un token et insère une session', async () => {
      tokenService.generate.mockReturnValue({
        token: 'guc_abc_xyz',
        tokenHash: 'hash-64-chars',
      });
      repo.create.mockResolvedValue(makeSession());

      const result = await service.createForUser(makeCtx(), {
        userId: 'user-uuid',
        ipAddress: '203.0.113.7',
        userAgent: 'Mozilla/5.0',
        deviceId: null,
        ttlSeconds: 86_400,
      });

      expect(result.token).toBe('guc_abc_xyz');
      expect(result.session.isCurrent).toBe(true);
      expect(repo.create).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          userId: 'user-uuid',
          tokenHash: 'hash-64-chars',
        }),
      );
    });

    it('la réponse ne contient pas tokenHash', async () => {
      tokenService.generate.mockReturnValue({
        token: 'guc_t',
        tokenHash: 'h',
      });
      repo.create.mockResolvedValue(makeSession());

      const result = await service.createForUser(makeCtx(), {
        userId: 'user-uuid',
        ipAddress: null,
        userAgent: null,
        deviceId: null,
        ttlSeconds: 3600,
      });

      expect(result.session).not.toHaveProperty('tokenHash');
      expect(result.session).not.toHaveProperty('token_hash');
    });
  });
});
