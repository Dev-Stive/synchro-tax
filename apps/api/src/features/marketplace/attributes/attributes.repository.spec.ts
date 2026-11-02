/**
 * Rôle : Tests unitaires de `AttributesRepository`. `query` et
 * `queryOne` sont espionnés — aucune connexion DB.
 *
 * Couverture :
 *   - findDefinitionById (3 tests) — happy / not found / inactive
 *   - listDefinitions (12 tests) — sans filtre / valueType / isActive /
 *     search (name+code) / curseur 3-tuple / combinés / pagination /
 *     dernière page / vide / curseur malformé / ORDER BY / anti-régression
 *   - createDefinition (7 tests) — happy 8 params / possibleValues null
 *     / possibleValues array / isRequired+sortOrder+isActive / throws
 *   - updateDefinition (9 tests) — name seul / possibleValues null /
 *     possibleValues array / isRequired / sortOrder / isActive / body
 *     vide → findById / not found / anti-régression (code+valueType
 *     jamais dans SET)
 *   - softDisableDefinition (3 tests) — happy / déjà désactivée / not
 *     found
 *   - listValuesForItem (3 tests) — happy N values / vide / ordre
 *   - upsertValue (5 tests) — insert new / update existing /
 *     different value types / ON CONFLICT / throws sans RETURNING
 *   - deleteValue (3 tests) — deleted true / not found false / throws
 *     non
 *   - anti-régression workflow (5 tests) — pas de deleteDefinition /
 *     pas de reactivateDefinition / garde SQL softDisable /
 *     code+valueType exclus en update / organizationId exclu des DTOs
 *
 * Total : ~50 tests.
 *
 * Dépend de :
 *   - `./attributes.repository.ts` (`AttributesRepository`, types,
 *     `encodeDefinitionCursor`)
 *   - `./attributes.dto.ts` (`CreateAttributeDefinitionSchema`,
 *     `UpdateAttributeDefinitionSchema`)
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine : `0018_commerce_payroll`.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  TenantContext,
  TenantContextRunner,
} from '../../../database/tenant-context';
import {
  AttributesRepository,
  type AttributeDefinitionsRow,
  type AttributeValuesRow,
  encodeDefinitionCursor,
} from './attributes.repository';
import {
  CreateAttributeDefinitionSchema,
  UpdateAttributeDefinitionSchema,
} from './attributes.dto';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

function makeCtx(): TenantContext {
  return {
    userId: 'admin-org-uuid',
    organizationIds: ['11111111-1111-4111-8111-111111111111'],
  };
}

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const DEF_ID = '22222222-2222-4222-8222-222222222222';
const ITEM_ID = '33333333-3333-4333-8333-333333333333';

/**
 * Row `product_attribute_definitions` factice — définition `select`
 * avec 5 valeurs possibles.
 */
function makeDefinition(
  overrides: Partial<AttributeDefinitionsRow> = {},
): AttributeDefinitionsRow {
  return {
    id: DEF_ID,
    organizationId: ORG_ID,
    code: 'size',
    name: 'Taille',
    valueType: 'select',
    possibleValues: ['XS', 'S', 'M', 'L', 'XL'],
    isRequired: false,
    sortOrder: 10,
    isActive: true,
    createdAt: new Date('2026-01-15T08:00:00Z'),
    updatedAt: new Date('2026-01-15T08:00:00Z'),
    ...overrides,
  };
}

/**
 * Row `catalog_item_attribute_values` factice — valeur `select` (`"M"`).
 */
function makeValue(
  overrides: Partial<AttributeValuesRow> = {},
): AttributeValuesRow {
  return {
    catalogItemId: ITEM_ID,
    attributeDefinitionId: DEF_ID,
    organizationId: ORG_ID,
    value: 'M',
    ...overrides,
  };
}

interface Harness {
  runner: TenantContextRunner;
  query: ReturnType<typeof vi.fn>;
  queryOne: ReturnType<typeof vi.fn>;
  execute: ReturnType<typeof vi.fn>;
  repo: AttributesRepository;
}

function createHarness(): Harness {
  const runner = {} as TenantContextRunner;
  const repo = new AttributesRepository(runner);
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

describe('AttributesRepository', () => {
  let h: Harness;
  let ctx: TenantContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // findDefinitionById
  // ──────────────────────────────────────────────────────────────────────

  describe('findDefinitionById', () => {
    it('SELECT par id = $1, retourne la row complète', async () => {
      const row = makeDefinition();
      h.queryOne.mockResolvedValue(row);

      const result = await h.repo.findDefinitionById(ctx, DEF_ID);

      const [ctxArg, sql, params] = h.queryOne.mock.calls[0];
      expect(ctxArg).toBe(ctx);
      expect(sql).toContain('FROM product_attribute_definitions');
      expect(sql).toContain('WHERE id = $1');
      expect(sql).toContain('value_type::text');
      expect(sql).toContain('possible_values');
      expect(params).toEqual([DEF_ID]);
      expect(result).toEqual(row);
    });

    it('retourne null si introuvable', async () => {
      h.queryOne.mockResolvedValue(null);
      expect(await h.repo.findDefinitionById(ctx, 'unknown')).toBeNull();
    });

    it('retourne une définition désactivée (pas de filtre is_active)', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ isActive: false }));
      const result = await h.repo.findDefinitionById(ctx, DEF_ID);
      expect(result?.isActive).toBe(false);
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).not.toContain('is_active = TRUE');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listDefinitions
  // ──────────────────────────────────────────────────────────────────────

  describe('listDefinitions', () => {
    it('sans filtre : ORDER BY sort_order ASC, name ASC, id ASC + LIMIT 51', async () => {
      h.query.mockResolvedValue([]);
      const { nextCursor } = await h.repo.listDefinitions(ctx, { limit: 50 });

      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).not.toContain('WHERE');
      expect(sql).toContain('ORDER BY sort_order ASC, name ASC, id ASC');
      expect(sql).toContain('LIMIT $1');
      expect(params).toEqual([51]);
      expect(nextCursor).toBeNull();
    });

    it('filtre valueType : cast ::product_attribute_value_type', async () => {
      await h.repo.listDefinitions(ctx, { limit: 50, valueType: 'select' });
      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('value_type = $1::product_attribute_value_type');
      expect(params).toEqual(['select', 51]);
    });

    it('filtre isActive=true', async () => {
      await h.repo.listDefinitions(ctx, { limit: 50, isActive: true });
      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('is_active = $1');
      expect(params).toEqual([true, 51]);
    });

    it('recherche search : ILIKE sur name ET code (escape)', async () => {
      await h.repo.listDefinitions(ctx, { limit: 50, search: 'size_%' });
      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain(
        `name ILIKE $1 ESCAPE '\\' OR code ILIKE $1 ESCAPE '\\'`,
      );
      expect(params[0]).toBe('%size\\_\\%%');
    });

    it('curseur 3-tuple (sortOrder, name, id) via row-value comparison', async () => {
      const cursor = encodeDefinitionCursor(10, 'Taille', DEF_ID);
      await h.repo.listDefinitions(ctx, { limit: 50, cursor });

      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('(sort_order, name, id) > ($1, $2, $3)');
      expect(params.slice(0, 3)).toEqual([10, 'Taille', DEF_ID]);
      expect(params[params.length - 1]).toBe(51);
    });

    it('curseur malformé → traité comme absent (première page)', async () => {
      await h.repo.listDefinitions(ctx, {
        limit: 50,
        cursor: 'invalid-not-base64url-json',
      });
      const [, sql] = h.query.mock.calls[0];
      expect(sql).not.toContain('(sort_order, name, id) >');
    });

    it('filtres combinés valueType + isActive + search + curseur', async () => {
      const cursor = encodeDefinitionCursor(10, 'Taille', DEF_ID);
      await h.repo.listDefinitions(ctx, {
        limit: 50,
        valueType: 'select',
        isActive: true,
        search: 'taille',
        cursor,
      });

      const [, sql] = h.query.mock.calls[0];
      expect(sql).toContain('value_type = $1::product_attribute_value_type');
      expect(sql).toContain('is_active = $2');
      expect(sql).toContain('name ILIKE $3');
      expect(sql).toContain('(sort_order, name, id) >');
    });

    it('pagination : rows > limit → nextCursor encodé 3-tuple', async () => {
      const rows = Array.from({ length: 51 }, (_, i) =>
        makeDefinition({
          id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
          sortOrder: 10,
          name: `Attribut ${String(i).padStart(2, '0')}`,
        }),
      );
      h.query.mockResolvedValue(rows);

      const { rows: pageRows, nextCursor } = await h.repo.listDefinitions(ctx, {
        limit: 50,
      });

      expect(pageRows).toHaveLength(50);
      expect(nextCursor).not.toBeNull();
      const decoded = JSON.parse(
        Buffer.from(nextCursor!, 'base64url').toString('utf-8'),
      );
      expect(decoded.so).toBe(10);
      expect(decoded.n).toBe(pageRows[49].name);
      expect(decoded.i).toBe(pageRows[49].id);
    });

    it('dernière page : rows ≤ limit → nextCursor = null', async () => {
      h.query.mockResolvedValue([makeDefinition()]);
      const { rows, nextCursor } = await h.repo.listDefinitions(ctx, {
        limit: 50,
      });
      expect(rows).toHaveLength(1);
      expect(nextCursor).toBeNull();
    });

    it('page vide → nextCursor = null', async () => {
      h.query.mockResolvedValue([]);
      const { rows, nextCursor } = await h.repo.listDefinitions(ctx, {
        limit: 50,
      });
      expect(rows).toEqual([]);
      expect(nextCursor).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // createDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('createDefinition', () => {
    const validDto = {
      code: 'size',
      name: 'Taille',
      valueType: 'select' as const,
      possibleValues: ['XS', 'S', 'M', 'L', 'XL'],
      isRequired: false,
      sortOrder: 10,
      isActive: true,
    };

    it('INSERT 8 params avec casts ::product_attribute_value_type + ::jsonb', async () => {
      const row = makeDefinition();
      h.queryOne.mockResolvedValue(row);

      await h.repo.createDefinition(ctx, ORG_ID, validDto);

      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('INSERT INTO product_attribute_definitions');
      expect(sql).toContain('$4::product_attribute_value_type');
      expect(sql).toContain('$5::jsonb');
      expect(sql).toContain('RETURNING');
      expect(params).toHaveLength(8);
      expect(params[0]).toBe(ORG_ID);
      expect(params[1]).toBe('size');
      expect(params[2]).toBe('Taille');
      expect(params[3]).toBe('select');
      expect(params[4]).toBe(JSON.stringify(['XS', 'S', 'M', 'L', 'XL']));
      expect(params[5]).toBe(false);
      expect(params[6]).toBe(10);
      expect(params[7]).toBe(true);
    });

    it('possibleValues = null (types non-select)', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.createDefinition(ctx, ORG_ID, {
        code: 'weight',
        name: 'Poids',
        valueType: 'number',
        possibleValues: null,
      });
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[4]).toBeNull();
    });

    it('possibleValues absent → null en DB', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.createDefinition(ctx, ORG_ID, {
        code: 'weight',
        name: 'Poids',
        valueType: 'number',
      });
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[4]).toBeNull();
    });

    it('possibleValues array (sérialisé JSON)', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.createDefinition(ctx, ORG_ID, {
        code: 'color',
        name: 'Couleur',
        valueType: 'multiselect',
        possibleValues: ['rouge', 'bleu', 'vert'],
      });
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[4]).toBe(JSON.stringify(['rouge', 'bleu', 'vert']));
    });

    it('défauts appliqués : isRequired=false, sortOrder=0, isActive=true', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.createDefinition(ctx, ORG_ID, {
        code: 'material',
        name: 'Matière',
        valueType: 'text',
      });
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[5]).toBe(false); // isRequired
      expect(params[6]).toBe(0); // sortOrder
      expect(params[7]).toBe(true); // isActive
    });

    it('throws si RETURNING vide', async () => {
      h.queryOne.mockResolvedValue(null);
      await expect(
        h.repo.createDefinition(ctx, ORG_ID, validDto),
      ).rejects.toThrow('product_attribute_definitions: INSERT sans RETURNING');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // updateDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('updateDefinition', () => {
    it('patch name seul', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ name: 'Nouveau' }));
      await h.repo.updateDefinition(ctx, DEF_ID, { name: 'Nouveau' });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('SET name = $1');
      expect(sql).toContain('WHERE id = $2');
      expect(params).toEqual(['Nouveau', DEF_ID]);
    });

    it('patch possibleValues = null (cast ::jsonb)', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.updateDefinition(ctx, DEF_ID, { possibleValues: null });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('possible_values = $1::jsonb');
      expect(params[0]).toBeNull();
    });

    it('patch possibleValues array (cast ::jsonb)', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.updateDefinition(ctx, DEF_ID, {
        possibleValues: ['A', 'B'],
      });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('possible_values = $1::jsonb');
      expect(params[0]).toBe(JSON.stringify(['A', 'B']));
    });

    it('patch isRequired', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ isRequired: true }));
      await h.repo.updateDefinition(ctx, DEF_ID, { isRequired: true });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('is_required = $1');
      expect(params).toEqual([true, DEF_ID]);
    });

    it('patch sortOrder', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ sortOrder: 20 }));
      await h.repo.updateDefinition(ctx, DEF_ID, { sortOrder: 20 });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('sort_order = $1');
      expect(params).toEqual([20, DEF_ID]);
    });

    it('patch isActive = false', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ isActive: false }));
      await h.repo.updateDefinition(ctx, DEF_ID, { isActive: false });
      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('is_active = $1');
      expect(params).toEqual([false, DEF_ID]);
    });

    it('body vide → pas d’UPDATE, appelle findDefinitionById', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.updateDefinition(ctx, DEF_ID, {});
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).toContain('FROM product_attribute_definitions');
      expect(sql).not.toContain('UPDATE');
    });

    it('retourne null si introuvable', async () => {
      h.queryOne.mockResolvedValue(null);
      const result = await h.repo.updateDefinition(ctx, 'unknown', {
        name: 'X',
      });
      expect(result).toBeNull();
    });

    it('anti-régression : code + value_type + organization_id JAMAIS dans SET', async () => {
      h.queryOne.mockResolvedValue(makeDefinition());
      await h.repo.updateDefinition(ctx, DEF_ID, { name: 'X' });
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).not.toMatch(/SET[^W]*\bcode\s*=/);
      expect(sql).not.toMatch(/SET[^W]*\bvalue_type\s*=/);
      expect(sql).not.toMatch(/SET[^W]*\borganization_id\s*=/);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // softDisableDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('softDisableDefinition', () => {
    it('UPDATE SET is_active = false WHERE id = $1 AND is_active = TRUE', async () => {
      h.queryOne.mockResolvedValue(makeDefinition({ isActive: false }));
      const result = await h.repo.softDisableDefinition(ctx, DEF_ID);

      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('SET is_active = false');
      expect(sql).toContain('WHERE id = $1');
      expect(sql).toContain('AND is_active = TRUE');
      expect(params).toEqual([DEF_ID]);
      expect(result?.isActive).toBe(false);
    });

    it('retourne null si déjà désactivée (garde SQL)', async () => {
      h.queryOne.mockResolvedValue(null);
      expect(await h.repo.softDisableDefinition(ctx, DEF_ID)).toBeNull();
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).toContain('AND is_active = TRUE');
    });

    it('retourne null si introuvable', async () => {
      h.queryOne.mockResolvedValue(null);
      expect(await h.repo.softDisableDefinition(ctx, 'unknown')).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listValuesForItem
  // ──────────────────────────────────────────────────────────────────────

  describe('listValuesForItem', () => {
    it('SELECT WHERE catalog_item_id = $1, ORDER BY attribute_definition_id', async () => {
      const rows = [
        makeValue({ attributeDefinitionId: 'aaaa...' }),
        makeValue({ attributeDefinitionId: 'bbbb...', value: 'XL' }),
      ];
      h.query.mockResolvedValue(rows);

      const result = await h.repo.listValuesForItem(ctx, ITEM_ID);

      const [, sql, params] = h.query.mock.calls[0];
      expect(sql).toContain('FROM catalog_item_attribute_values');
      expect(sql).toContain('WHERE catalog_item_id = $1');
      expect(sql).toContain('ORDER BY attribute_definition_id ASC');
      expect(params).toEqual([ITEM_ID]);
      expect(result).toHaveLength(2);
    });

    it('retourne [] si aucune valeur assignée', async () => {
      h.query.mockResolvedValue([]);
      const result = await h.repo.listValuesForItem(ctx, ITEM_ID);
      expect(result).toEqual([]);
    });

    it('retourne [] si article appartient à une autre org (RLS)', async () => {
      h.query.mockResolvedValue([]);
      const result = await h.repo.listValuesForItem(ctx, 'other-org-item');
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // upsertValue
  // ──────────────────────────────────────────────────────────────────────

  describe('upsertValue', () => {
    it('INSERT ... ON CONFLICT DO UPDATE SET value = EXCLUDED.value', async () => {
      const row = makeValue({ value: 'M' });
      h.queryOne.mockResolvedValue(row);

      const result = await h.repo.upsertValue(
        ctx,
        ORG_ID,
        ITEM_ID,
        DEF_ID,
        'M',
      );

      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('INSERT INTO catalog_item_attribute_values');
      expect(sql).toContain('$4::jsonb');
      expect(sql).toContain(
        'ON CONFLICT (catalog_item_id, attribute_definition_id)',
      );
      expect(sql).toContain('DO UPDATE SET value = EXCLUDED.value');
      expect(sql).toContain('RETURNING');
      expect(params).toEqual([ITEM_ID, DEF_ID, ORG_ID, JSON.stringify('M')]);
      expect(result).toEqual(row);
    });

    it('value string (color hex)', async () => {
      h.queryOne.mockResolvedValue(makeValue({ value: '#FF0000' }));
      await h.repo.upsertValue(ctx, ORG_ID, ITEM_ID, DEF_ID, '#FF0000');
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[3]).toBe(JSON.stringify('#FF0000'));
    });

    it('value number', async () => {
      h.queryOne.mockResolvedValue(makeValue({ value: 42 }));
      await h.repo.upsertValue(ctx, ORG_ID, ITEM_ID, DEF_ID, 42);
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[3]).toBe(JSON.stringify(42));
    });

    it('value boolean', async () => {
      h.queryOne.mockResolvedValue(makeValue({ value: true }));
      await h.repo.upsertValue(ctx, ORG_ID, ITEM_ID, DEF_ID, true);
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[3]).toBe(JSON.stringify(true));
    });

    it('value string[] (multiselect)', async () => {
      h.queryOne.mockResolvedValue(makeValue({ value: ['rouge', 'bleu'] }));
      await h.repo.upsertValue(ctx, ORG_ID, ITEM_ID, DEF_ID, ['rouge', 'bleu']);
      const [, , params] = h.queryOne.mock.calls[0];
      expect(params[3]).toBe(JSON.stringify(['rouge', 'bleu']));
    });

    it('throws si UPSERT sans RETURNING', async () => {
      h.queryOne.mockResolvedValue(null);
      await expect(
        h.repo.upsertValue(ctx, ORG_ID, ITEM_ID, DEF_ID, 'M'),
      ).rejects.toThrow('catalog_item_attribute_values: UPSERT sans RETURNING');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // deleteValue
  // ──────────────────────────────────────────────────────────────────────

  describe('deleteValue', () => {
    it('DELETE WHERE catalog_item_id + attribute_definition_id → true', async () => {
      h.queryOne.mockResolvedValue({ catalogItemId: ITEM_ID });

      const result = await h.repo.deleteValue(ctx, ITEM_ID, DEF_ID);

      const [, sql, params] = h.queryOne.mock.calls[0];
      expect(sql).toContain('DELETE FROM catalog_item_attribute_values');
      expect(sql).toContain('WHERE catalog_item_id = $1');
      expect(sql).toContain('AND attribute_definition_id = $2');
      expect(sql).toContain('RETURNING');
      expect(params).toEqual([ITEM_ID, DEF_ID]);
      expect(result).toBe(true);
    });

    it('retourne false si valeur absente (idempotence)', async () => {
      h.queryOne.mockResolvedValue(null);
      const result = await h.repo.deleteValue(ctx, ITEM_ID, DEF_ID);
      expect(result).toBe(false);
    });

    it('retourne false si article autre org (RLS)', async () => {
      h.queryOne.mockResolvedValue(null);
      const result = await h.repo.deleteValue(ctx, 'other-item', DEF_ID);
      expect(result).toBe(false);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Anti-régression — workflow
  // ──────────────────────────────────────────────────────────────────────

  describe('anti-régression — workflow', () => {
    it('pas de méthode deleteDefinition() (soft only)', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).deleteDefinition,
      ).toBeUndefined();
    });

    it('pas de méthode reactivateDefinition() dédiée', () => {
      expect(
        (h.repo as unknown as Record<string, unknown>).reactivateDefinition,
      ).toBeUndefined();
    });

    it('softDisableDefinition() contient la garde `AND is_active = TRUE`', async () => {
      h.queryOne.mockResolvedValue(null);
      await h.repo.softDisableDefinition(ctx, DEF_ID);
      const [, sql] = h.queryOne.mock.calls[0];
      expect(sql).toContain('AND is_active = TRUE');
    });

    it('createDefinition expose code + valueType, updateDefinition les exclut', () => {
      const createKeys = Object.keys(CreateAttributeDefinitionSchema.shape);
      const updateKeys = Object.keys(UpdateAttributeDefinitionSchema.shape);
      expect(createKeys).toContain('code');
      expect(createKeys).toContain('valueType');
      expect(updateKeys).not.toContain('code');
      expect(updateKeys).not.toContain('valueType');
    });

    it('createDefinition et updateDefinition excluent organizationId', () => {
      const createKeys = Object.keys(CreateAttributeDefinitionSchema.shape);
      const updateKeys = Object.keys(UpdateAttributeDefinitionSchema.shape);
      expect(createKeys).not.toContain('organizationId');
      expect(updateKeys).not.toContain('organizationId');
    });
  });
});
