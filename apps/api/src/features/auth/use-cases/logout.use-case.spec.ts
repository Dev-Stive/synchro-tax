/**
 * Rôle : Tests unitaires de `LogoutUseCase`.
 *
 * Vérifie :
 *   - succès → `{ revoked: true }`
 *   - session introuvable → `{ revoked: false }` (pas de throw)
 *   - `ctx.userId` absent → throw `Error` (défense en profondeur)
 *
 * Dépend de :
 *   - `apps/api/src/features/auth/use-cases/logout.use-case.ts`
 *
 * Ressources DB touchées : AUCUNE (mocks).
 *
 * Migrations d'origine : 0002_identity
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import { LogoutUseCase } from './logout.use-case';

function makeCtx(): TenantContext {
  return { userId: 'user-uuid', organizationIds: [] };
}

describe('LogoutUseCase', () => {
  let sessions: ReturnType<typeof makeSessions>;
  let useCase: LogoutUseCase;

  function makeSessions() {
    return { revokeSession: vi.fn() };
  }

  beforeEach(() => {
    sessions = makeSessions();
    useCase = new LogoutUseCase(sessions as never);
  });

  it('succès → { revoked: true }', async () => {
    sessions.revokeSession.mockResolvedValue({} as never);

    const result = await useCase.execute(makeCtx(), { sessionId: 'sess-uuid' });

    expect(result.revoked).toBe(true);
    expect(sessions.revokeSession).toHaveBeenCalledWith(
      expect.anything(),
      'user-uuid',
      'sess-uuid',
      { reason: 'user_logout' },
      'sess-uuid',
    );
  });

  it('session introuvable → { revoked: false } (idempotent)', async () => {
    sessions.revokeSession.mockRejectedValue(new Error('not found'));

    const result = await useCase.execute(makeCtx(), { sessionId: 'sess-uuid' });

    expect(result.revoked).toBe(false);
  });

  it('ctx.userId absent → throw Error', async () => {
    await expect(
      useCase.execute(
        { userId: null, organizationIds: [] },
        { sessionId: 's' },
      ),
    ).rejects.toThrow(Error);
  });
});
