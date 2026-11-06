/**
 * Rôle : Tests unitaires de `ProductTypesRepository`. `query` et
 * `queryOne` sont espionnés — aucune connexion DB.
 *
 * ⚠️ **Table globale en lecture seule** — pas de `create`, `update`,
 *    `softDisable`, `delete`. Anti-régression testée.
 *
 * Couverture :
 *   - list (10 tests) — sans filtre / scope / isActive / search /
 *     escape % et _ / combinés / LIMIT+OFFSET corrects / total via
 *     COUNT / page vide avec total > 0 / ORDER BY
 *   - findByCode (3 tests) — happy / not found / code désactivé
 *     (pas de filtre is_active)
 *   - anti-régression (5 tests) — pas de create / update / delete /
 *     softDisable / DTO sans mutation
 *
 * Total : ~18 tests.
 *
 * Dépend de : ./product-types.repository.ts, ./product-types.dto.ts,
 * vitest
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine : `0018_commerce_payroll` (seed 28 types),
 * `0021_rls_supabase_hardening` (REVOKE).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantContextRunner,
} from '../../../database/tenant-context';
import {
  ProductTypesRepository,
  type ProductTypeRow,
} from './product-types.repository';
import { ListProductTypesQuerySchema } from './product-types.dto';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

function makeCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

function makeRow(overrides: Partial<ProductTypeRow> = {}): ProductTypeRow {
  return {
    code: 'tshirt',
    label: 'T-shirt',
    scope: 'fashion',
    iconName: 'shirt',
    attributeHints: { size: 'select', color: 'color' },
    isActive: true,
    sortOrder: 10,
    createdAt: new Date('2026-01-15T08:00:00Z'),
    ...overrides,
  };
}

interface Harness {
  runner: TenantContextRunner;
  query: ReturnType<typeof vi.fn>;
  queryOne: ReturnType<typeof vi.fn>;
  repo: ProductTypesRepository;
}

function createHarness(): Harness {
  const runner = {} as TenantContextRunner;
  const repo = new ProductTypesRepository(runner);
  const query = vi.fn().mockResolvedValue([]);
  const queryOne = vi.fn().mockResolvedValue(null);

  (repo as unknown as { query: typeof query }).query = query;
  (repo as unknown as { queryOne: typeof queryOne }).queryOne = queryOne;

  return { runner, query, queryOne, repo };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('ProductTypesRepository', () => {
  let h: Harness;
  let ctx: TenantContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // list
  // ──────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('sans filtre : 2 requêtes (COUNT + SELECT), ORDER BY sort_order, code', async () => {
      h.queryOne.mockResolvedValue({ total: '28' });
      h.query.mockResolvedValue([makeRow()]);

      const result = await h.repo.list(ctx, { limit: 50, offset: 0 });

      // 1. COUNT (queryOne) sans LIMIT
      const [ctxArg, countSql, countParams] = h.queryOne.mock.calls[0];
      expect(ctxArg).toBe(ctx);
      expect(countSql).toContain('SELECT COUNT(*)::text AS total');
      expect(countSql).toContain('FROM product_types');
      expect(countSql).not.toContain('LIMIT');
      expect(countParams).toEqual([]);

      // 2. SELECT paginé (query)
      const [, rowSql, rowParams] = h.query.mock.calls[0];
      expect(rowSql).toContain('FROM product_types');
      expect(rowSql).toContain('ORDER BY sort_order ASC, code ASC');
      expect(rowSql).toContain('LIMIT $1 OFFSET $2');
      expect(rowParams).toEqual([50, 0]);

      // Résultat
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(28);
    });

    it('filtre scope : cast ::product_type_scope', async () => {
      h.queryOne.mockResolvedValue({ total: '5' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, {
        limit: 50,
        offset: 0,
        scope: 'fashion',
      });

      // COUNT avec filtre
      const [, countSql, countParams] = h.queryOne.mock.calls[0];
      expect(countSql).toContain('WHERE scope = $1::product_type_scope');
      expect(countParams).toEqual(['fashion']);

      // SELECT avec filtre + pagination
      const [, rowSql, rowParams] = h.query.mock.calls[0];
      expect(rowSql).toContain('WHERE scope = $1::product_type_scope');
      expect(rowSql).toContain('LIMIT $2 OFFSET $3');
      expect(rowParams).toEqual(['fashion', 50, 0]);
    });

    it('filtre isActive=true', async () => {
      h.queryOne.mockResolvedValue({ total: '10' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, { limit: 50, offset: 0, isActive: true });

      const [, countSql, countParams] = h.queryOne.mock.calls[0];
      expect(countSql).toContain('WHERE is_active = $1');
      expect(countParams).toEqual([true]);
    });

    it('recherche search : ILIKE sur label ET code', async () => {
      h.queryOne.mockResolvedValue({ total: '3' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, {
        limit: 50,
        offset: 0,
        search: 'shirt',
      });

      const [, countSql, countParams] = h.queryOne.mock.calls[0];
      expect(countSql).toContain(
        `label ILIKE $1 ESCAPE '\\' OR code ILIKE $1 ESCAPE '\\'`,
      );
      expect(countParams).toEqual(['%shirt%']);
    });

    it('escape % et _ dans search', async () => {
      h.queryOne.mockResolvedValue({ total: '0' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, {
        limit: 50,
        offset: 0,
        search: 'tshirt_%',
      });

      const [, , countParams] = h.queryOne.mock.calls[0];
      expect(countParams[0]).toBe('%tshirt\\_\\%%');
    });

    it('filtres combinés scope + isActive + search', async () => {
      h.queryOne.mockResolvedValue({ total: '2' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, {
        limit: 50,
        offset: 0,
        scope: 'fashion',
        isActive: true,
        search: 'shirt',
      });

      const [, countSql, countParams] = h.queryOne.mock.calls[0];
      expect(countSql).toContain('scope = $1::product_type_scope');
      expect(countSql).toContain('is_active = $2');
      expect(countSql).toContain('label ILIKE $3');
      expect(countParams).toEqual(['fashion', true, '%shirt%']);
    });

    it('LIMIT et OFFSET indices corrects (après filtres)', async () => {
      h.queryOne.mockResolvedValue({ total: '0' });
      h.query.mockResolvedValue([]);

      await h.repo.list(ctx, {
        limit: 20,
        offset: 40,
        scope: 'fashion',
        isActive: true,
      });

      // 2 filtres → LIMIT $3, OFFSET $4
      const [, rowSql, rowParams] = h.query.mock.calls[0];
      expect(rowSql).toContain('LIMIT $3 OFFSET $4');
      expect(rowParams).toEqual(['fashion', true, 20, 40]);
    });

    it('total retourné depuis COUNT (conversion string → number)', async () => {
      h.queryOne.mockResolvedValue({ total: '28' });
      h.query.mockResolvedValue([]);

      const result = await h.repo.list(ctx, { limit: 50, offset: 0 });

      expect(result.total).toBe(28);
      expect(typeof result.total).toBe('number');
    });

    it('page vide avec total > 0 (OFFSET au-delà du total)', async () => {
      h.queryOne.mockResolvedValue({ total: '28' });
      h.query.mockResolvedValue([]); // page vide

      const result = await h.repo.list(ctx, { limit: 50, offset: 1000 });

      expect(result.items).toEqual([]);
      // Le total reste correct malgré la page vide
      expect(result.total).toBe(28);
    });

    it('COUNT null (erreur silencieuse) → total = 0', async () => {
      h.queryOne.mockResolvedValue(null);
      h.query.mockResolvedValue([]);

      const result = await h.repo.list(ctx, { limit: 50, offset: 0 });

      expect(result.total).toBe(0);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findByCode
  // ──────────────────────────────────────────────────────────────────────

  describe('findByCode', () => {
    it('SELECT par code = $1, retourne la row complète', async () => {
      const row = makeRow();
      h.queryOne.mockResolvedValue(row);

      const result = await h.repo.findByCode(ctx, 'tshirt');

      const [ctxArg, sql, params] = h.queryOne.mock.calls[0];
      expect(ctxArg).toBe(ctx);
      expect(sql).toContain('FROM product_types');
      expect(sql).toContain('WHERE code = $1');
      expect(sql).toContain('attribute_hints');
      expect(params).toEqual(['tshirt']);
      expect(result).toEqual(row);
    });

    it('retourne null si code inconnu', async () => {
      h.queryOne.mockResolvedValue(null);
      const result = await h.repo.findByCode(ctx, 'unknown');
      expect(result).toBeNull();
    });

    it('retourne un type désactivé (pas de filtre is_active)', async () => {
      h.queryOne.mockResolvedValue(makeRow({ isActive: false }));
      const result = await h.repo.findByCode(ctx, 'tshirt');
      expect(result?.isActive).toBe(false);
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).not.toContain('is_active');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — workflow read-only
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — workflow read-only', () => {
    it('pas de méthode create()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).create,
      ).toBeUndefined();
    });

    it('pas de méthode update()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).update,
      ).toBeUndefined();
    });

    it('pas de méthode delete()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).delete,
      ).toBeUndefined();
    });

    it('pas de méthode softDisable()', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).softDisable,
      ).toBeUndefined();
    });

    it('DTO ListProductTypesQuery ne contient aucun champ de mutation', () => {
      const keys = Object.keys(ListProductTypesQuerySchema.shape);
      // Champs autorisés : filtres + pagination uniquement.
      expect(keys.sort()).toEqual(
        ['isActive', 'limit', 'offset', 'scope', 'search'].sort(),
      );
      // Aucun champ d'écriture exposé.
      expect(keys).not.toContain('label');
      expect(keys).not.toContain('attributeHints');
      expect(keys).not.toContain('sortOrder');
    });
  });
});
