/**
 * Rôle : Tests unitaires du `RolesService`.
 *
 * Périmètre :
 *   - Pass-through repo pour les lectures (`findById`, `findByCode`,
 *     `list`, `listSystem`, `listCustom`)
 *   - 404 sur `findById`, `findByCode`, `update`, `delete`,
 *     `setPermissions` si introuvable
 *   - **409 `roles.system_role_immutable`** sur `update`, `delete`,
 *     `setPermissions` si `is_system = TRUE` (business rule enforced
 *     par le service, pas par la DB)
 *   - `setPermissions` : délègue au `RolePermissionsRepository`
 *
 * ⚠️ **Pas de test sur les guards** — couvert par les specs de
 *    contrôleur (`PlatformRoleGuard` metadata).
 *
 * Dépend de :
 *   - `./roles.service.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 */

import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { RolesRow } from './roles.repository';
import { RolesService } from './roles.service';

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

const ROLE_SYSTEM_ID = '33333333-3333-4333-8333-333333333333';
const ROLE_CUSTOM_ID = '44444444-4444-4444-8444-444444444444';
const ORG_ID = '11111111-1111-4111-8111-111111111111';

function makeSystemRole(overrides: Partial<RolesRow> = {}): RolesRow {
  return {
    id: ROLE_SYSTEM_ID,
    code: 'org_owner',
    label: 'Propriétaire',
    scopeKind: 'organization',
    organizationId: null,
    isSystem: true,
    createdAt: new Date('2026-01-01T08:00:00Z'),
    ...overrides,
  };
}

function makeCustomRole(overrides: Partial<RolesRow> = {}): RolesRow {
  return {
    id: ROLE_CUSTOM_ID,
    code: 'custom_billing_viewer',
    label: 'Lecteur des factures',
    scopeKind: 'organization',
    organizationId: ORG_ID,
    isSystem: false,
    createdAt: new Date('2026-02-15T10:30:00Z'),
    ...overrides,
  };
}

interface Harness {
  repo: {
    findById: ReturnType<typeof vi.fn>;
    findByCode: ReturnType<typeof vi.fn>;
    list: ReturnType<typeof vi.fn>;
    listSystem: ReturnType<typeof vi.fn>;
    listCustom: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  rolePermissions: { setPermissions: ReturnType<typeof vi.fn> };
  service: RolesService;
}

function createHarness(): Harness {
  const repo = {
    findById: vi.fn(),
    findByCode: vi.fn(),
    list: vi.fn(),
    listSystem: vi.fn(),
    listCustom: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  const rolePermissions = { setPermissions: vi.fn() };
  const service = new RolesService(repo as never, rolePermissions as never);
  return { repo, rolePermissions, service };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('RolesService', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // findById
  // ──────────────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('happy path : DTO mappé (createdAt ISO)', async () => {
      h.repo.findById.mockResolvedValue(makeSystemRole());

      const result = await h.service.findById(ctx, ROLE_SYSTEM_ID);

      expect(h.repo.findById).toHaveBeenCalledWith(ctx, ROLE_SYSTEM_ID);
      expect(result).toEqual({
        id: ROLE_SYSTEM_ID,
        code: 'org_owner',
        label: 'Propriétaire',
        scopeKind: 'organization',
        organizationId: null,
        isSystem: true,
        createdAt: '2026-01-01T08:00:00.000Z',
      });
    });

    it('404 si introuvable', async () => {
      h.repo.findById.mockResolvedValue(null);
      await expect(h.service.findById(ctx, ROLE_SYSTEM_ID)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('404 avec code roles.not_found', async () => {
      h.repo.findById.mockResolvedValue(null);
      await expect(
        h.service.findById(ctx, ROLE_SYSTEM_ID),
      ).rejects.toMatchObject({
        response: expect.objectContaining({ code: 'roles.not_found' }),
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findByCode
  // ──────────────────────────────────────────────────────────────────────

  describe('findByCode', () => {
    it('happy path mode système (orgId omis)', async () => {
      h.repo.findByCode.mockResolvedValue(makeSystemRole());

      const result = await h.service.findByCode(ctx, 'org_owner');

      expect(h.repo.findByCode).toHaveBeenCalledWith(
        ctx,
        'org_owner',
        undefined,
      );
      expect(result.code).toBe('org_owner');
    });

    it('happy path mode custom (orgId fourni)', async () => {
      h.repo.findByCode.mockResolvedValue(makeCustomRole());

      const result = await h.service.findByCode(
        ctx,
        'custom_billing_viewer',
        ORG_ID,
      );

      expect(h.repo.findByCode).toHaveBeenCalledWith(
        ctx,
        'custom_billing_viewer',
        ORG_ID,
      );
      expect(result.organizationId).toBe(ORG_ID);
    });

    it('404 si introuvable', async () => {
      h.repo.findByCode.mockResolvedValue(null);
      await expect(h.service.findByCode(ctx, 'unknown')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // list
  // ──────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('happy path : { items, nextCursor } mappé', async () => {
      h.repo.list.mockResolvedValue({
        rows: [makeSystemRole(), makeCustomRole()],
        nextCursor: 'cursor-opaque',
      });

      const result = await h.service.list(ctx, { limit: 50 });

      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe('cursor-opaque');
    });

    it('items vide → { items: [], nextCursor: null }', async () => {
      h.repo.list.mockResolvedValue({ rows: [], nextCursor: null });
      const result = await h.service.list(ctx, { limit: 50 });
      expect(result).toEqual({ items: [], nextCursor: null });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listSystem
  // ──────────────────────────────────────────────────────────────────────

  describe('listSystem', () => {
    it('happy path : tableau mappé (9 rôles seed)', async () => {
      const rows = Array.from({ length: 9 }, (_, i) =>
        makeSystemRole({
          id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
          code: `role_${i}`,
        }),
      );
      h.repo.listSystem.mockResolvedValue(rows);

      const result = await h.service.listSystem(ctx);
      expect(result).toHaveLength(9);
    });

    it('vide OK', async () => {
      h.repo.listSystem.mockResolvedValue([]);
      const result = await h.service.listSystem(ctx);
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listCustom
  // ──────────────────────────────────────────────────────────────────────

  describe('listCustom', () => {
    it('happy path : délègue avec organizationId', async () => {
      h.repo.listCustom.mockResolvedValue([makeCustomRole()]);

      const result = await h.service.listCustom(ctx, ORG_ID);

      expect(h.repo.listCustom).toHaveBeenCalledWith(ctx, ORG_ID);
      expect(result).toHaveLength(1);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // create
  // ──────────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('happy path système : passe (ctx, input) au repo', async () => {
      h.repo.create.mockResolvedValue(makeSystemRole());

      const input = {
        code: 'new_builtin',
        label: 'Nouveau',
        scopeKind: 'organization' as const,
        organizationId: null,
        isSystem: true,
      };
      const result = await h.service.create(ctx, input);

      expect(h.repo.create).toHaveBeenCalledWith(ctx, input);
      expect(result.isSystem).toBe(true);
    });

    it('happy path custom : organizationId propagé', async () => {
      h.repo.create.mockResolvedValue(makeCustomRole());

      const input = {
        code: 'custom_billing_viewer',
        label: 'Lecteur',
        scopeKind: 'organization' as const,
        organizationId: ORG_ID,
        isSystem: false,
      };
      await h.service.create(ctx, input);

      expect(h.repo.create).toHaveBeenCalledWith(ctx, input);
    });

    it('propagation 409 (code existant)', async () => {
      h.repo.create.mockRejectedValue(
        new ConflictException('Code déjà existant'),
      );

      await expect(
        h.service.create(ctx, {
          code: 'org_owner',
          label: 'Doublon',
          scopeKind: 'organization',
          organizationId: null,
          isSystem: true,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // update
  // ──────────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('happy path custom : délègue au repo', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      h.repo.update.mockResolvedValue(
        makeCustomRole({ label: 'Nouveau label' }),
      );

      const result = await h.service.update(ctx, ROLE_CUSTOM_ID, {
        label: 'Nouveau label',
      });

      expect(h.repo.update).toHaveBeenCalledWith(ctx, ROLE_CUSTOM_ID, {
        label: 'Nouveau label',
      });
      expect(result.label).toBe('Nouveau label');
    });

    it('404 si introuvable', async () => {
      h.repo.findById.mockResolvedValue(null);

      await expect(
        h.service.update(ctx, 'unknown', { label: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('409 system_role_immutable si is_system=true', async () => {
      h.repo.findById.mockResolvedValue(makeSystemRole());

      await expect(
        h.service.update(ctx, ROLE_SYSTEM_ID, { label: 'X' }),
      ).rejects.toThrow(ConflictException);

      // Le repo.update n'est JAMAIS appelé
      expect(h.repo.update).not.toHaveBeenCalled();
    });

    it('409 avec code roles.system_role_immutable', async () => {
      h.repo.findById.mockResolvedValue(makeSystemRole());

      await expect(
        h.service.update(ctx, ROLE_SYSTEM_ID, { label: 'X' }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'roles.system_role_immutable',
        }),
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // delete
  // ──────────────────────────────────────────────────────────────────────

  describe('delete', () => {
    it('happy path custom : void', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      h.repo.delete.mockResolvedValue(true);

      await expect(
        h.service.delete(ctx, ROLE_CUSTOM_ID),
      ).resolves.toBeUndefined();
      expect(h.repo.delete).toHaveBeenCalledWith(ctx, ROLE_CUSTOM_ID);
    });

    it('404 si introuvable', async () => {
      h.repo.findById.mockResolvedValue(null);

      await expect(h.service.delete(ctx, 'unknown')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('409 si is_system=true (repo.delete jamais appelé)', async () => {
      h.repo.findById.mockResolvedValue(makeSystemRole());

      await expect(h.service.delete(ctx, ROLE_SYSTEM_ID)).rejects.toThrow(
        ConflictException,
      );

      expect(h.repo.delete).not.toHaveBeenCalled();
    });

    it('propagation 409 (FK bloquante — rôle référencé)', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      h.repo.delete.mockRejectedValue(new ConflictException('Rôle référencé'));

      await expect(h.service.delete(ctx, ROLE_CUSTOM_ID)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // setPermissions
  // ──────────────────────────────────────────────────────────────────────

  describe('setPermissions', () => {
    it('happy path custom : délègue à RolePermissionsRepository', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      h.rolePermissions.setPermissions.mockResolvedValue([
        'accounting.read',
        'organization.read',
      ]);

      const result = await h.service.setPermissions(ctx, ROLE_CUSTOM_ID, {
        permissionCodes: ['organization.read', 'accounting.read'],
      });

      expect(h.rolePermissions.setPermissions).toHaveBeenCalledWith(
        ctx,
        ROLE_CUSTOM_ID,
        ['organization.read', 'accounting.read'],
      );
      expect(result).toEqual({
        roleId: ROLE_CUSTOM_ID,
        permissionCodes: ['accounting.read', 'organization.read'],
      });
    });

    it('tableau vide : dépouille le rôle', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      h.rolePermissions.setPermissions.mockResolvedValue([]);

      const result = await h.service.setPermissions(ctx, ROLE_CUSTOM_ID, {
        permissionCodes: [],
      });

      expect(result.permissionCodes).toEqual([]);
    });

    it('404 si rôle introuvable', async () => {
      h.repo.findById.mockResolvedValue(null);

      await expect(
        h.service.setPermissions(ctx, 'unknown', {
          permissionCodes: ['organization.read'],
        }),
      ).rejects.toThrow(NotFoundException);

      expect(h.rolePermissions.setPermissions).not.toHaveBeenCalled();
    });

    it('409 si is_system=true (RolePermissions jamais appelé)', async () => {
      h.repo.findById.mockResolvedValue(makeSystemRole());

      await expect(
        h.service.setPermissions(ctx, ROLE_SYSTEM_ID, {
          permissionCodes: ['organization.read'],
        }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'roles.system_role_immutable',
        }),
      });

      expect(h.rolePermissions.setPermissions).not.toHaveBeenCalled();
    });

    it('propagation 400 (permissionCode inconnu — FK)', async () => {
      h.repo.findById.mockResolvedValue(makeCustomRole());
      const fkError = new Error('foreign key violation');
      (fkError as unknown as { code: string }).code = '23503';
      h.rolePermissions.setPermissions.mockRejectedValue(fkError);

      await expect(
        h.service.setPermissions(ctx, ROLE_CUSTOM_ID, {
          permissionCodes: ['unknown.permission'],
        }),
      ).rejects.toThrow('foreign key violation');
    });
  });
});
