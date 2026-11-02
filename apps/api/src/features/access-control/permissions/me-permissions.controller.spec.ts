/**
 * Rôle : Tests unitaires du `MePermissionsController`.
 *
 * Périmètre :
 *   - Pass-through vers `ResolvePermissionsUseCase`
 *   - Tri alphabétique du Set
 *   - Comportement Set vide → `{ permissions: [] }`
 *   - 500 si `ctx.userId` absent
 *
 * Dépend de :
 *   - `./me-permissions.controller.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 */

import { InternalServerErrorException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { MePermissionsController } from './me-permissions.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: 'user-uuid',
    organizationIds: [],
    organizationId: null, // /me/* → null
    permissions: new Set(),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

const ORG_ID = '11111111-1111-4111-8111-111111111111';

interface Harness {
  resolvePermissions: { execute: ReturnType<typeof vi.fn> };
  controller: MePermissionsController;
}

function createHarness(): Harness {
  const resolvePermissions = { execute: vi.fn() };
  const controller = new MePermissionsController(resolvePermissions as never);
  return { resolvePermissions, controller };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('MePermissionsController', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // Validation ctx
  // ──────────────────────────────────────────────────────────────────────

  describe('validation ctx', () => {
    it('ctx.userId null → 500', async () => {
      await expect(
        h.controller.myPermissions(makeCtx({ userId: null }), {
          organizationId: ORG_ID,
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('ne fait aucun appel au use-case si ctx.userId manquant', async () => {
      await expect(
        h.controller.myPermissions(makeCtx({ userId: null }), {
          organizationId: ORG_ID,
        }),
      ).rejects.toThrow();

      expect(h.resolvePermissions.execute).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Happy path
  // ──────────────────────────────────────────────────────────────────────

  describe('happy path', () => {
    it('retourne les permissions triées alphabétiquement', async () => {
      h.resolvePermissions.execute.mockResolvedValue(
        new Set(['organization.read', 'accounting.read', 'members.manage']),
      );

      const result = await h.controller.myPermissions(ctx, {
        organizationId: ORG_ID,
      });

      expect(result.permissions).toEqual([
        'accounting.read',
        'members.manage',
        'organization.read',
      ]);
    });

    it('délègue au use-case avec les bons paramètres', async () => {
      h.resolvePermissions.execute.mockResolvedValue(new Set());

      await h.controller.myPermissions(ctx, {
        organizationId: ORG_ID,
        periodFrom: '2026-01-01',
        periodTo: '2026-12-31',
      });

      expect(h.resolvePermissions.execute).toHaveBeenCalledWith(ctx, {
        userId: 'user-uuid',
        organizationId: ORG_ID,
        periodFrom: '2026-01-01',
        periodTo: '2026-12-31',
      });
    });

    it('periodFrom / periodTo omis → transmis undefined', async () => {
      h.resolvePermissions.execute.mockResolvedValue(new Set());

      await h.controller.myPermissions(ctx, { organizationId: ORG_ID });

      expect(h.resolvePermissions.execute).toHaveBeenCalledWith(ctx, {
        userId: 'user-uuid',
        organizationId: ORG_ID,
        periodFrom: undefined,
        periodTo: undefined,
      });
    });

    it('Set avec 1 élément → tableau 1 élément', async () => {
      h.resolvePermissions.execute.mockResolvedValue(
        new Set(['organization.read']),
      );

      const result = await h.controller.myPermissions(ctx, {
        organizationId: ORG_ID,
      });

      expect(result.permissions).toEqual(['organization.read']);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Set vide
  // ──────────────────────────────────────────────────────────────────────

  describe('Set vide', () => {
    it('Set vide → { permissions: [] } (pas 404)', async () => {
      h.resolvePermissions.execute.mockResolvedValue(new Set());

      const result = await h.controller.myPermissions(ctx, {
        organizationId: ORG_ID,
      });

      expect(result).toEqual({ permissions: [] });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Fail-closed (org inconnue)
  // ──────────────────────────────────────────────────────────────────────

  describe('fail-closed', () => {
    it('org inconnue / hors RLS → Set vide → 200 avec []', async () => {
      // Le use-case retourne un Set vide (la vue ne matche pas l'org)
      h.resolvePermissions.execute.mockResolvedValue(new Set());

      const result = await h.controller.myPermissions(ctx, {
        organizationId: '00000000-0000-4000-8000-000000000000',
      });

      // 200 OK avec set vide — pas de 404, pas de fuite d'existence
      expect(result).toEqual({ permissions: [] });
    });
  });
});
