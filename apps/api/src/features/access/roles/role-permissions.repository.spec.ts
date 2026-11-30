/**
 * Rôle : Tests unitaires du `RolePermissionsRepository` intégré à `roles`. Les méthodes
 * héritées de `SqlRepository` (`query`, `queryOne`, `execute`) sont
 * espionnées via `vi.spyOn` — aucune connexion DB, aucun réseau.
 *
 * ⚠️ **Table de jointure PURE** — pas de `create`/`update`/`delete`
 *    unitaire, uniquement 4 méthodes bulk :
 *      - `listByRole` (SELECT par rôle)
 *      - `listByRoleIds` (SELECT bulk par tableau de rôles)
 *      - `hasPermission` (SELECT EXISTS par couple)
 *      - `setPermissions` (CTE DELETE + INSERT atomique)
 *
 * Stratégie :
 *   - Instanciation directe du repo avec un `TenantContextRunner`
 *     factice (le runner n'est pas appelé directement — les helpers
 *     `query`/`queryOne`/`execute` sont stubbés).
 *   - Chaque test vérifie (a) le SQL émis (regex sur le texte), (b)
 *     les paramètres liés (`$1`, `$2`…), (c) le résultat mappé.
 *
 * Couverture exhaustive :
 *   - **listByRole** :
 *     - happy path : SELECT WHERE role_id = $1, ORDER BY permission_code ASC
 *     - retour vide (rôle sans permission) → []
 *     - vérifie l'ORDER BY stable (contrat documenté)
 *   - **listByRoleIds** :
 *     - happy path : SELECT WHERE role_id = ANY($1::uuid[]),
 *       ORDER BY role_id, permission_code
 *     - early return sur tableau vide → pas d'appel SQL
 *     - retour vide si aucun rôle n'a de permission
 *   - **hasPermission** :
 *     - true si EXISTS retourne true
 *     - false si EXISTS retourne false
 *     - false si `queryOne` retourne `null` (défense en profondeur)
 *   - **setPermissions** :
 *     - happy path (non-empty) : CTE avec DELETE + INSERT +
 *       unnest + RETURNING, retour trié
 *     - tableau vide → même code path, RETURNING retourne 0 rows,
 *       retour [] (pas de DELETE-only séparé)
 *     - retour trié alphabétiquement (contrat frontend)
 *     - vérifie que `$2` est un tableau passé à `unnest()`
 *     - vérifie que le CTE contient bien `DELETE FROM role_permissions`
 *     - vérifie que l'INSERT cible `role_permissions`
 *     - vérifie le cast `::text[]` sur $2
 *   - **anti-régression** :
 *     - le repo n'expose PAS de méthode `create`/`update`/`delete`
 *       (contrat bulk-only)
 *     - le repo n'expose PAS de méthode `addPermission`/`removePermission`
 *       (contrat set-replace, pas de mutation granulaire)
 *
 * Dépend de :
 *   - `./role-permissions.repository.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `001_reference_data` (seed — relations role_permissions)
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantContextRunner,
} from '../../../database/tenant-context';
import {
  RolePermissionsRepository,
  type RolePermissionsRow,
} from './role-permissions.repository';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Contexte tenant minimal — pas utilisé par les policies de test. */
function makeCtx(): TenantContext {
  return {
    userId: 'admin-platform-uuid',
    organizationIds: [],
  };
}

/** UUIDs valides pour les tests. */
const ROLE_OWNER_ID = '11111111-1111-4111-8111-111111111111';
const ROLE_ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const ROLE_CUSTOM_ID = '33333333-3333-4333-8333-333333333333';

/** Row `role_permissions` factice — 1 paire. */
function makeRow(
  overrides: Partial<RolePermissionsRow> = {},
): RolePermissionsRow {
  return {
    roleId: ROLE_OWNER_ID,
    permissionCode: 'organization.read',
    ...overrides,
  };
}

/**
 * Harness : `SqlRepository` helpers espionnés.
 */
interface Harness {
  runner: TenantContextRunner;
  query: ReturnType<typeof vi.fn>;
  queryOne: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
  repo: RolePermissionsRepository;
}

function createHarness(): Harness {
  const runner = {} as TenantContextRunner;
  const repo = new RolePermissionsRepository(runner);
  const query = vi.fn().mockResolvedValue([]);
  const queryOne = vi.fn().mockResolvedValue(null);
  const execute = vi.fn().mockResolvedValue(0);

  (repo as unknown as { query: typeof query }).query = query;
  (repo as unknown as { queryOne: typeof queryOne }).queryOne = queryOne;
  (repo as unknown as { execute: typeof execute }).execute = execute;

  return { runner, query, queryOne, execute, repo };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('RolePermissionsRepository', () => {
  let h: Harness;
  let ctx: TenantContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRole
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRole', () => {
    it('SELECT par role_id = $1, ORDER BY permission_code ASC', async () => {
      const rows = [
        makeRow({ permissionCode: 'accounting.read' }),
        makeRow({ permissionCode: 'members.manage' }),
        makeRow({ permissionCode: 'organization.read' }),
      ];
      h.query.mockResolvedValue(rows);

      const result = await h.repo.listByRole(ctx, ROLE_OWNER_ID);

      expect(h.query).toHaveBeenCalledTimes(1);
      const [ctxArg, sql, params] = h.query.mock.calls[0];
      expect(ctxArg).toBe(ctx);
      expect(sql).toContain('FROM role_permissions');
      expect(sql).toContain('WHERE role_id = $1');
      expect(sql).toContain('ORDER BY permission_code ASC');
      expect(sql).not.toContain('LIMIT');
      expect(params).toEqual([ROLE_OWNER_ID]);
      expect(result).toEqual(rows);
    });

    it('retour vide (rôle sans permission) → []', async () => {
      h.query.mockResolvedValue([]);
      const result = await h.repo.listByRole(ctx, ROLE_CUSTOM_ID);
      expect(result).toEqual([]);
    });

    it('vérifie le contrat ORDER BY (frontend peut afficher sans tri)', async () => {
      h.query.mockResolvedValue([]);
      await h.repo.listByRole(ctx, ROLE_OWNER_ID);
      const [, sql] = h.query.mock.calls[0];
      // L'ORDER BY est obligatoire — c'est un contrat documenté
      expect(sql).toMatch(/ORDER BY permission_code ASC/);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listByRoleIds
  // ──────────────────────────────────────────────────────────────────────

  describe('listByRoleIds', () => {
    it('early return : tableau vide → pas d’appel SQL', async () => {
      const result = await h.repo.listByRoleIds(ctx, []);

      expect(result).toEqual([]);
      expect(h.query).not.toHaveBeenCalled();
      expect(h.queryOne).not.toHaveBeenCalled();
      expect(h.execute).not.toHaveBeenCalled();
    });

    it('SELECT WHERE role_id = ANY($1::uuid[]), ORDER BY role_id, permission_code', async () => {
      const rows = [
        makeRow({
          roleId: ROLE_ADMIN_ID,
          permissionCode: 'organization.read',
        }),
        makeRow({
          roleId: ROLE_OWNER_ID,
          permissionCode: 'accounting.read',
        }),
        makeRow({
          roleId: ROLE_OWNER_ID,
          permissionCode: 'members.manage',
        }),
      ];
      h.query.mockResolvedValue(rows);

      const result = await h.repo.listByRoleIds(ctx, [
        ROLE_OWNER_ID,
        ROLE_ADMIN_ID,
      ]);

      expect(h.query).toHaveBeenCalledTimes(1);
      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('FROM role_permissions');
      expect(sql).toContain('WHERE role_id = ANY($1::uuid[])');
      expect(sql).toContain('ORDER BY role_id ASC, permission_code ASC');
      expect(params).toEqual([[ROLE_OWNER_ID, ROLE_ADMIN_ID]]);
      expect(result).toEqual(rows);
    });

    it('1 seul rôle : passe quand même par un tableau (contrat uniforme)', async () => {
      h.query.mockResolvedValue([]);
      await h.repo.listByRoleIds(ctx, [ROLE_OWNER_ID]);
      const [, , params] = h.query.mock.calls[0];
      // Le paramètre est TOUJOURS un tableau (jamais un scalaire)
      expect(params).toEqual([[ROLE_OWNER_ID]]);
    });

    it('retour vide si aucun rôle n’a de permission', async () => {
      h.query.mockResolvedValue([]);
      const result = await h.repo.listByRoleIds(ctx, [
        ROLE_OWNER_ID,
        ROLE_ADMIN_ID,
      ]);
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // hasPermission
  // ──────────────────────────────────────────────────────────────────────

  describe('hasPermission', () => {
    it('EXISTS retourne true → return true', async () => {
      h.queryOne.mockResolvedValue({ exists: true });

      const result = await h.repo.hasPermission(
        ctx,
        ROLE_OWNER_ID,
        'organization.read',
      );

      expect(h.queryOne).toHaveBeenCalledTimes(1);
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('SELECT EXISTS(');
      expect(sql).toContain('FROM role_permissions');
      expect(sql).toContain('WHERE role_id = $1');
      expect(sql).toContain('AND permission_code = $2');
      expect(params).toEqual([ROLE_OWNER_ID, 'organization.read']);
      expect(result).toBe(true);
    });

    it('EXISTS retourne false → return false', async () => {
      h.queryOne.mockResolvedValue({ exists: false });

      const result = await h.repo.hasPermission(
        ctx,
        ROLE_CUSTOM_ID,
        'platform.manage_users',
      );

      expect(result).toBe(false);
    });

    it('queryOne retourne null (défense en profondeur) → false', async () => {
      // Cas théorique : `SELECT EXISTS(...)` retourne TOUJOURS 1 ligne
      // (true ou false). Mais si un bug/crash renvoyait null, on
      // considère par défaut « pas la permission » (fail-closed).
      h.queryOne.mockResolvedValue(null);

      const result = await h.repo.hasPermission(
        ctx,
        ROLE_OWNER_ID,
        'organization.read',
      );

      expect(result).toBe(false);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // setPermissions
  // ──────────────────────────────────────────────────────────────────────

  describe('setPermissions', () => {
    it('happy path : CTE avec DELETE + INSERT + unnest + RETURNING', async () => {
      const returned = [
        { permissionCode: 'accounting.read' },
        { permissionCode: 'members.manage' },
        { permissionCode: 'organization.read' },
      ];
      h.query.mockResolvedValue(returned);

      const result = await h.repo.setPermissions(ctx, ROLE_OWNER_ID, [
        'organization.read',
        'members.manage',
        'accounting.read',
      ]);

      expect(h.query).toHaveBeenCalledTimes(1);
      const [ctxArg, sql, params] = h.query.mock.calls[0];
      expect(ctxArg).toBe(ctx);

      // Le SQL contient bien le CTE DELETE + INSERT
      expect(sql).toContain('WITH deleted AS (');
      expect(sql).toContain('DELETE FROM role_permissions WHERE role_id = $1');
      expect(sql).toContain(
        'INSERT INTO role_permissions (role_id, permission_code)',
      );
      expect(sql).toContain('SELECT $1, unnest($2::text[])');
      expect(sql).toContain('RETURNING permission_code');

      // Les paramètres sont bien [roleId, codes[]]
      expect(params).toEqual([
        ROLE_OWNER_ID,
        ['organization.read', 'members.manage', 'accounting.read'],
      ]);

      // Le retour est trié alphabétiquement
      expect(result).toEqual([
        'accounting.read',
        'members.manage',
        'organization.read',
      ]);
    });

    it('tableau vide → même code path, RETURNING retourne 0 rows, retour []', async () => {
      h.query.mockResolvedValue([]); // INSERT 0 rows → RETURNING vide

      const result = await h.repo.setPermissions(ctx, ROLE_CUSTOM_ID, []);

      expect(h.query).toHaveBeenCalledTimes(1);
      const [, sql, params] = h.query.mock.calls[0];
      // Le code path est IDENTIQUE (pas de branche DELETE-only)
      expect(sql).toContain('WITH deleted AS (');
      expect(sql).toContain('INSERT INTO role_permissions');
      expect(params).toEqual([ROLE_CUSTOM_ID, []]);
      expect(result).toEqual([]);
    });

    it('retour trié alphabétiquement (contrat frontend)', async () => {
      // PG retourne les rows dans un ordre non déterministe
      h.query.mockResolvedValue([
        { permissionCode: 'payroll.write' },
        { permissionCode: 'accounting.read' },
        { permissionCode: 'members.manage' },
      ]);

      const result = await h.repo.setPermissions(ctx, ROLE_OWNER_ID, [
        'payroll.write',
        'accounting.read',
        'members.manage',
      ]);

      // Le repo réordonne explicitement
      expect(result).toEqual([
        'accounting.read',
        'members.manage',
        'payroll.write',
      ]);
    });

    it('`$2` est un tableau passé à `unnest()` (jamais un scalaire)', async () => {
      h.query.mockResolvedValue([]);

      await h.repo.setPermissions(ctx, ROLE_OWNER_ID, ['organization.read']);

      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('unnest($2::text[])');
      // Le paramètre est un tableau, même avec 1 seul code
      expect(Array.isArray(params[1])).toBe(true);
      expect(params[1]).toEqual(['organization.read']);
    });

    it('SQL bien formé : CTE avant INSERT, DELETE avant INSERT', async () => {
      h.query.mockResolvedValue([]);
      await h.repo.setPermissions(ctx, ROLE_OWNER_ID, ['organization.read']);
      const [, sql] = h.query.mock.calls[0];

      // Ordre syntaxique : WITH ... DELETE ... ) INSERT ... SELECT ... RETURNING
      const withIdx = sql.indexOf('WITH deleted AS');
      const deleteIdx = sql.indexOf('DELETE FROM role_permissions');
      const insertIdx = sql.indexOf('INSERT INTO role_permissions');
      const returningIdx = sql.indexOf('RETURNING');

      expect(withIdx).toBeGreaterThan(-1);
      expect(deleteIdx).toBeGreaterThan(withIdx);
      expect(insertIdx).toBeGreaterThan(deleteIdx);
      expect(returningIdx).toBeGreaterThan(insertIdx);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — contrat bulk-only
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — contrat bulk-only', () => {
    it('le repo n’expose PAS de méthode create()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).create,
      ).toBeUndefined();
    });

    it('le repo n’expose PAS de méthode update()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).update,
      ).toBeUndefined();
    });

    it('le repo n’expose PAS de méthode delete()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).delete,
      ).toBeUndefined();
    });

    it('le repo n’expose PAS de méthode addPermission()', () => {
      // Le contrat est set-replace, PAS mutation granulaire.
      // Ajouter `addPermission(roleId, code)` casserait l'idempotence
      // et créerait une race condition possible avec un removePermission.
      expect(
        (h.repo as unknown as Record<string, unknown>).addPermission,
      ).toBeUndefined();
    });

    it('le repo n’expose PAS de méthode removePermission()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).removePermission,
      ).toBeUndefined();
    });

    it('le repo n’expose PAS de méthode upsert()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).upsert,
      ).toBeUndefined();
    });

    it('les 4 méthodes exposées sont listByRole, listByRoleIds, hasPermission, setPermissions', () => {
      expect(typeof h.repo.listByRole).toBe('function');
      expect(typeof h.repo.listByRoleIds).toBe('function');
      expect(typeof h.repo.hasPermission).toBe('function');
      expect(typeof h.repo.setPermissions).toBe('function');
    });
  });
});
