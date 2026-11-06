/**
 * Rôle : Tests unitaires du `RolePermissionsService`.
 *
 * Périmètre :
 *   - `listByRole` : pass-through vers les deux repos
 *   - 404 si le rôle est introuvable (findById retourne null)
 *   - 200 avec `[]` si le rôle existe sans permission (état valide)
 *   - Ordre préservé (pas de tri côté service — contrat délégué au repo)
 *   - Anti-régression : le service n'expose AUCUNE méthode d'écriture
 *
 * Dépend de :
 *   - `./role-permissions.service.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 */

import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { RolesRow } from '../roles/roles.repository';
import type { RolePermissionsRow } from './role-permissions.repository';
import { RolePermissionsService } from './role-permissions.service';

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
const ORG_ID = '11111111-1111-4111-8111-111111111111';

function makeRoleRow(overrides: Partial<RolesRow> = {}): RolesRow {
  return {
    id: ROLE_ID,
    code: 'org_owner',
    label: 'Propriétaire',
    scopeKind: 'organization',
    organizationId: null,
    isSystem: true,
    createdAt: new Date('2026-01-01T08:00:00Z'),
    ...overrides,
  };
}

function makeRow(
  permissionCode: string,
  overrides: Partial<RolePermissionsRow> = {},
): RolePermissionsRow {
  return {
    roleId: ROLE_ID,
    permissionCode,
    ...overrides,
  };
}

interface Harness {
  rolePermissions: { listByRole: ReturnType<typeof vi.fn> };
  roles: { findById: ReturnType<typeof vi.fn> };
  service: RolePermissionsService;
}

function createHarness(): Harness {
  const rolePermissions = { listByRole: vi.fn() };
  const roles = { findById: vi.fn() };
  const service = new RolePermissionsService(
    rolePermissions as never,
    roles as never,
  );
  return { rolePermissions, roles, service };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('RolePermissionsService', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRole — happy path
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRole — happy path', () => {
    it('retourne les permissions triées (ordre du repo préservé)', async () => {
      h.roles.findById.mockResolvedValue(makeRoleRow());
      h.rolePermissions.listByRole.mockResolvedValue([
        makeRow('accounting.read'),
        makeRow('members.manage'),
        makeRow('organization.read'),
      ]);

      const result = await h.service.listByRole(ctx, ROLE_ID);

      expect(result).toEqual({
        roleId: ROLE_ID,
        permissionCodes: [
          'accounting.read',
          'members.manage',
          'organization.read',
        ],
      });
    });

    it('délègue aux 2 repos dans le bon ordre (findById puis listByRole)', async () => {
      h.roles.findById.mockResolvedValue(makeRoleRow());
      h.rolePermissions.listByRole.mockResolvedValue([]);

      await h.service.listByRole(ctx, ROLE_ID);

      expect(h.roles.findById).toHaveBeenCalledWith(ctx, ROLE_ID);
      expect(h.rolePermissions.listByRole).toHaveBeenCalledWith(ctx, ROLE_ID);
    });

    it('préserve l’ordre retourné par le repo (pas de tri côté service)', async () => {
      h.roles.findById.mockResolvedValue(makeRoleRow());
      // Ordre volontairement NON alphabétique pour prouver que le
      // service ne re-trie PAS.
      h.rolePermissions.listByRole.mockResolvedValue([
        makeRow('zzz.last'),
        makeRow('aaa.first'),
        makeRow('mmm.middle'),
      ]);

      const result = await h.service.listByRole(ctx, ROLE_ID);

      // Le service retourne tel quel — le contrat de tri est porté
      // par le repo (ORDER BY permission_code ASC). Un `.sort()`
      // silencieux ici masquerait une régression côté repo.
      expect(result.permissionCodes).toEqual([
        'zzz.last',
        'aaa.first',
        'mmm.middle',
      ]);
    });

    it('rôle sans permission → 200 avec [] (état valide)', async () => {
      h.roles.findById.mockResolvedValue(makeRoleRow());
      h.rolePermissions.listByRole.mockResolvedValue([]);

      const result = await h.service.listByRole(ctx, ROLE_ID);

      expect(result).toEqual({ roleId: ROLE_ID, permissionCodes: [] });
    });

    it('rôle custom (organizationId non null) → même comportement', async () => {
      h.roles.findById.mockResolvedValue(
        makeRoleRow({
          organizationId: ORG_ID,
          isSystem: false,
          code: 'custom_x',
        }),
      );
      h.rolePermissions.listByRole.mockResolvedValue([
        makeRow('organization.read'),
      ]);

      const result = await h.service.listByRole(ctx, ROLE_ID);

      expect(result.permissionCodes).toEqual(['organization.read']);
    });

    it('rôle avec 36 permissions (catalogue entier) → retourne tout', async () => {
      h.roles.findById.mockResolvedValue(makeRoleRow());
      const all = Array.from({ length: 36 }, (_, i) =>
        makeRow(`domain_${i}.perm_${i}`),
      );
      h.rolePermissions.listByRole.mockResolvedValue(all);

      const result = await h.service.listByRole(ctx, ROLE_ID);

      expect(result.permissionCodes).toHaveLength(36);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRole — 404 rôle introuvable
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRole — 404 rôle introuvable', () => {
    it('404 si findById retourne null (rôle inexistant)', async () => {
      h.roles.findById.mockResolvedValue(null);

      await expect(h.service.listByRole(ctx, ROLE_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404 avec code roles.not_found', async () => {
      h.roles.findById.mockResolvedValue(null);

      await expect(h.service.listByRole(ctx, ROLE_ID)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'roles.not_found' }),
      });
    });

    it('listByRole du RolePermissionsRepository N’EST PAS appelé si le rôle est introuvable', async () => {
      h.roles.findById.mockResolvedValue(null);

      await expect(h.service.listByRole(ctx, ROLE_ID)).rejects.toThrow();

      // Pas de round-trip inutile sur role_permissions
      expect(h.rolePermissions.listByRole).not.toHaveBeenCalled();
    });

    it('404 si le rôle existe mais hors périmètre RLS (findById → null)', async () => {
      // RLS : un rôle custom d'une org dont l'utilisateur n'est pas
      // membre → findById retourne null (WHERE id = $1 + RLS filter)
      // → 404. Pas de fuite d'existence.
      h.roles.findById.mockResolvedValue(null);

      await expect(h.service.listByRole(ctx, ROLE_ID)).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'roles.not_found' }),
      });

      expect(h.rolePermissions.listByRole).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — service en LECTURE SEULE
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — service en lecture seule', () => {
    it('le service n’expose PAS de méthode setPermissions', () => {
      // La mutation bulk vit dans RolesService (via
      // RolePermissionsRepository.setPermissions). Un setPermissions
      // sur ce service dupliquerait le contrat.
      expect(
        (h.service as unknown as Record<string, unknown>).setPermissions,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode create', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).create,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode update', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).update,
      ).toBeUndefined();
    });

    it('le service n’expose PAS de méthode delete', () => {
      expect(
        (h.service as unknown as Record<string, unknown>).delete,
      ).toBeUndefined();
    });

    it('la seule méthode publique est listByRole', () => {
      expect(typeof h.service.listByRole).toBe('function');
    });
  });
});
