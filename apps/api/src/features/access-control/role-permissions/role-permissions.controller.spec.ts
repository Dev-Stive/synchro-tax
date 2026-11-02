/**
 * Rôle : Tests unitaires du `RolePermissionsController`.
 *
 * Périmètre :
 *   - Pass-through `svc.listByRole(ctx, roleId)`
 *   - Propagation d'exceptions (404)
 *   - Absence de `@UseGuards` / `@RequirePermission` (SessionGuard-only)
 *   - Absence d'autres routes (write) sur ce contrôleur
 *
 * Dépend de :
 *   - `./role-permissions.controller.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 */

import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { RolePermissionsResponseDto } from './role-permissions.dto';
import { RolePermissionsController } from './role-permissions.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: 'admin-platform-uuid',
    organizationIds: [],
    organizationId: null,
    permissions: new Set(['platform.manage_users']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

const ROLE_ID = '33333333-3333-4333-8333-333333333333';

function makeResponse(
  overrides: Partial<RolePermissionsResponseDto> = {},
): RolePermissionsResponseDto {
  return {
    roleId: ROLE_ID,
    permissionCodes: ['accounting.read', 'organization.read'],
    ...overrides,
  };
}

interface Harness {
  svc: { listByRole: ReturnType<typeof vi.fn> };
  controller: RolePermissionsController;
}

function createHarness(): Harness {
  const svc = { listByRole: vi.fn() };
  const controller = new RolePermissionsController(svc as never);
  return { svc, controller };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('RolePermissionsController', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRole — pass-through
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRole', () => {
    it('pass-through : appelle svc.listByRole(ctx, roleId)', async () => {
      const expected = makeResponse();
      h.svc.listByRole.mockResolvedValue(expected);

      const result = await h.controller.listByRole(ctx, ROLE_ID);

      expect(h.svc.listByRole).toHaveBeenCalledWith(ctx, ROLE_ID);
      expect(result).toBe(expected);
    });

    it('roleId transmis tel quel (pas de transformation)', async () => {
      h.svc.listByRole.mockResolvedValue(makeResponse());

      const uuid = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
      await h.controller.listByRole(ctx, uuid);

      expect(h.svc.listByRole).toHaveBeenCalledWith(ctx, uuid);
    });

    it('rôle avec permissions vides → pass-through (200 avec [])', async () => {
      h.svc.listByRole.mockResolvedValue({
        roleId: ROLE_ID,
        permissionCodes: [],
      });

      const result = await h.controller.listByRole(ctx, ROLE_ID);

      expect(result).toEqual({ roleId: ROLE_ID, permissionCodes: [] });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRole — propagation 404
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRole — propagation 404', () => {
    it('propage NotFoundException (rôle introuvable)', async () => {
      h.svc.listByRole.mockRejectedValue(
        new NotFoundException('Rôle introuvable'),
      );

      await expect(h.controller.listByRole(ctx, ROLE_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('code roles.not_found transmis tel quel', async () => {
      h.svc.listByRole.mockRejectedValue(
        new NotFoundException({
          code: 'roles.not_found',
          status: 404,
        }),
      );

      await expect(h.controller.listByRole(ctx, ROLE_ID)).rejects.toMatchObject(
        {
          response: expect.objectContaining({ code: 'roles.not_found' }),
        },
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — SessionGuard-only (pas de guards locaux)
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — SessionGuard-only', () => {
    it('listByRole n’a PAS de @UseGuards local (SessionGuard global suffit)', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        RolePermissionsController.prototype.listByRole,
      );
      // undefined = pas de guards locaux. Les guards globaux
      // (SessionGuard, OrganizationGuard, PermissionsGuard) sont
      // appliqués par APP_GUARD dans CommonModule, pas par metadata
      // de méthode.
      expect(guards).toBeUndefined();
    });

    it('le contrôleur n’expose QUE listByRole (pas de write direct)', () => {
      const methods = Object.getOwnPropertyNames(
        RolePermissionsController.prototype,
      ).filter(
        (m) =>
          m !== 'constructor' &&
          typeof (
            RolePermissionsController.prototype as unknown as Record<
              string,
              unknown
            >
          )[m] === 'function',
      );

      // Une seule méthode publique
      expect(methods).toEqual(['listByRole']);

      // Pas de create/update/delete/setPermissions
      const proto = RolePermissionsController.prototype as unknown as Record<
        string,
        unknown
      >;
      expect(proto.create).toBeUndefined();
      expect(proto.update).toBeUndefined();
      expect(proto.delete).toBeUndefined();
      expect(proto.setPermissions).toBeUndefined();
    });
  });
});
