/**
 * Rôle : Tests unitaires de `MfaRecoveryCodesService`. Repository mocké,
 * ConfigService mocké — aucune connexion DB.
 *
 * Vérifie :
 *   - génération de 10 codes au format XXXXX-XXXXX
 *   - suppression des anciens codes avant génération
 *   - hash HMAC stocké (jamais le code en clair)
 *   - vérification + consommation atomique
 *   - refus si code introuvable/déjà utilisé
 *   - listForUser compte correctement les remaining
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/mfa-recovery-codes/mfa-recovery-codes.service.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0019_channels_security
 */

import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import type { RecoveryCodeRow } from './mfa-recovery-codes.repository';
import { MfaRecoveryCodesService } from './mfa-recovery-codes.service';

function makeCtx(): TenantContext {
  return { userId: 'user-uuid', organizationIds: [] };
}

function makeRow(overrides: Partial<RecoveryCodeRow> = {}): RecoveryCodeRow {
  return {
    id: 'code-uuid',
    codeHash: 'deadbeef',
    createdAt: new Date('2026-06-01T10:00:00Z'),
    usedAt: null,
    ...overrides,
  };
}

function makeConfig() {
  return {
    get: vi.fn().mockReturnValue('0123456789abcdef0123456789abcdef'),
  };
}

describe('MfaRecoveryCodesService', () => {
  let repo: ReturnType<typeof makeRepo>;
  let service: MfaRecoveryCodesService;

  function makeRepo() {
    return {
      listByUser: vi.fn(),
      countUnusedByUser: vi.fn(),
      findUnusedByUserAndHash: vi.fn(),
      batchInsert: vi.fn(),
      markUsed: vi.fn(),
      deleteAllForUser: vi.fn(),
      deleteExpired: vi.fn(),
    };
  }

  beforeEach(() => {
    repo = makeRepo();
    service = new MfaRecoveryCodesService(repo as never, makeConfig() as never);
  });

  // ══════════════════════════════════════════════════════════════════════════
  // generateForUser
  // ══════════════════════════════════════════════════════════════════════════

  describe('generateForUser', () => {
    it('supprime les anciens codes puis insère 10 codes', async () => {
      repo.deleteAllForUser.mockResolvedValue(10);
      repo.batchInsert.mockResolvedValue(10);

      await service.generateForUser(makeCtx(), 'user-uuid');

      expect(repo.deleteAllForUser).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
      );
      expect(repo.batchInsert).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
        expect.arrayContaining([expect.stringMatching(/^[0-9a-f]{64}$/)]),
      );
    });

    it('génère des codes au format XXXXX-XXXXX', async () => {
      repo.batchInsert.mockResolvedValue(10);

      const codes = await service.generateForUser(makeCtx(), 'user-uuid');

      expect(codes).toHaveLength(10);
      for (const code of codes) {
        expect(code).toMatch(/^[A-HJ-KM-NP-Z2-9]{5}-[A-HJ-KM-NP-Z2-9]{5}$/);
      }
    });

    it('ne stocke JAMAIS le code en clair (seulement le hash)', async () => {
      let capturedHashes: string[] = [];
      repo.batchInsert.mockImplementation(
        (_ctx: unknown, _userId: string, hashes: string[]) => {
          capturedHashes = hashes;
          return Promise.resolve(hashes.length);
        },
      );

      const codes = await service.generateForUser(makeCtx(), 'user-uuid');

      // Aucun hash ne doit égaler un code en clair
      for (const code of codes) {
        expect(capturedHashes).not.toContain(code);
      }
      // Tous les hashes sont en hex 64 chars
      for (const hash of capturedHashes) {
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // verifyAndConsume
  // ══════════════════════════════════════════════════════════════════════════

  describe('verifyAndConsume', () => {
    it('consomme un code valide', async () => {
      repo.findUnusedByUserAndHash.mockResolvedValue(makeRow());
      repo.markUsed.mockResolvedValue(true);

      await expect(
        service.verifyAndConsume(makeCtx(), 'user-uuid', 'A1B2C-3D4E5'),
      ).resolves.toBe(true);

      expect(repo.markUsed).toHaveBeenCalledWith(
        expect.anything(),
        'code-uuid',
      );
    });

    it('refuse 400 si le code est introuvable', async () => {
      repo.findUnusedByUserAndHash.mockResolvedValue(null);

      await expect(
        service.verifyAndConsume(makeCtx(), 'user-uuid', 'A1B2C-3D4E5'),
      ).rejects.toThrow(BadRequestException);

      expect(repo.markUsed).not.toHaveBeenCalled();
    });

    it('refuse 400 si le code vient d’être consommé par une course', async () => {
      repo.findUnusedByUserAndHash.mockResolvedValue(makeRow());
      repo.markUsed.mockResolvedValue(false);

      await expect(
        service.verifyAndConsume(makeCtx(), 'user-uuid', 'A1B2C-3D4E5'),
      ).rejects.toThrow(BadRequestException);
    });

    it('normalise la casse et les espaces', async () => {
      repo.findUnusedByUserAndHash.mockResolvedValue(makeRow());
      repo.markUsed.mockResolvedValue(true);

      await service.verifyAndConsume(makeCtx(), 'user-uuid', '  a1b2c-3d4e5  ');

      expect(repo.findUnusedByUserAndHash).toHaveBeenCalledWith(
        expect.anything(),
        'user-uuid',
        expect.stringMatching(/^[0-9a-f]{64}$/),
      );
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // listForUser
  // ══════════════════════════════════════════════════════════════════════════

  describe('listForUser', () => {
    it('compte correctement les remaining', async () => {
      repo.listByUser.mockResolvedValue([
        makeRow({ id: 'a', usedAt: null }),
        makeRow({ id: 'b', usedAt: null }),
        makeRow({ id: 'c', usedAt: new Date() }),
      ]);

      const result = await service.listForUser(makeCtx(), 'user-uuid');

      expect(result.total).toBe(3);
      expect(result.remaining).toBe(2);
      expect(result.codes).toHaveLength(3);
    });
  });
});
