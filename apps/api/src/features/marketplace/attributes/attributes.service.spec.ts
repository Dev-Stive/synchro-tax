/**
 * Rôle : Tests unitaires de `AttributesService`. Le repo est mocké
 * via `vi.fn()` — aucune connexion DB.
 *
 * Périmètre :
 *   - 8 méthodes publiques couvertes
 *   - 3 helpers purs testés indirectement (`toTenantCtx`,
 *     `requireOrgId`, `assertPossibleValuesCompatibility`,
 *     `validateValueAgainstDefinition`)
 *   - 7 codes d'erreur vérifiés (codes stables + structure RFC 7807)
 *
 * Couverture exhaustive :
 *   - `findDefinitionById` : happy, 404
 *   - `listDefinitions` : happy, vide
 *   - `createDefinition` : happy, 500 si orgId null
 *   - `updateDefinition` : happy sans possibleValues, happy avec
 *     possibleValues valides, 422 select→null, 422 text→values,
 *     404 fetch, 404 update race
 *   - `softDisableDefinition` : happy, 404 (fetch null), 409 (déjà
 *     désactivée)
 *   - `listValuesForItem` : happy, vide
 *   - `upsertValue` : 6 happy (un par valueType), 500 si orgId null,
 *     404 définition, 422 text/number/color/select/multiselect/boolean
 *     mismatch, 422 select not in possibleValues, 422 multiselect
 *     not in possibleValues, 422 text too long
 *   - `deleteValue` : happy, 404
 *
 * Total : ~30 tests.
 *
 * Dépend de : ./attributes.service.ts, vitest
 */

import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { AttributesService } from './attributes.service';
import type {
  AttributeDefinitionsRow,
  AttributeValuesRow,
} from './attributes.repository';
import type { AttributesRepository } from './attributes.repository';
import type {
  AttributeValueType,
  CreateAttributeDefinitionDto,
  SetAttributeValueDto,
  UpdateAttributeDefinitionDto,
} from './attributes.dto';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const DEF_ID = '33333333-3333-4333-8333-333333333333';
const ITEM_ID = '44444444-4444-4444-8444-444444444444';

function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: USER_ID,
    organizationIds: [ORG_ID],
    organizationId: ORG_ID,
    permissions: new Set(['marketplace.read', 'marketplace.write']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: 'membership-uuid',
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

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

function makeDefinitionForType(
  valueType: AttributeValueType,
  possibleValues: string[] | null = null,
): AttributeDefinitionsRow {
  return makeDefinition({ valueType, possibleValues });
}

function makeValueRow(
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
  repo: {
    findDefinitionById: ReturnType<typeof vi.fn>;
    listDefinitions: ReturnType<typeof vi.fn>;
    createDefinition: ReturnType<typeof vi.fn>;
    updateDefinition: ReturnType<typeof vi.fn>;
    softDisableDefinition: ReturnType<typeof vi.fn>;
    listValuesForItem: ReturnType<typeof vi.fn>;
    upsertValue: ReturnType<typeof vi.fn>;
    deleteValue: ReturnType<typeof vi.fn>;
  };
  service: AttributesService;
}

function createHarness(): Harness {
  const repo = {
    findDefinitionById: vi.fn(),
    listDefinitions: vi.fn(),
    createDefinition: vi.fn(),
    updateDefinition: vi.fn(),
    softDisableDefinition: vi.fn(),
    listValuesForItem: vi.fn(),
    upsertValue: vi.fn(),
    deleteValue: vi.fn(),
  };
  const service = new AttributesService(
    repo as unknown as AttributesRepository,
  );
  return { repo, service };
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE
// ══════════════════════════════════════════════════════════════════════════════

describe('AttributesService', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ──────────────────────────────────────────────────────────────────────
  // findDefinitionById
  // ──────────────────────────────────────────────────────────────────────

  describe('findDefinitionById', () => {
    it('happy path : retourne le DTO mappé (dates ISO)', async () => {
      h.repo.findDefinitionById.mockResolvedValue(makeDefinition());

      const result = await h.service.findDefinitionById(ctx, DEF_ID);

      expect(h.repo.findDefinitionById).toHaveBeenCalledWith(
        expect.objectContaining({ userId: USER_ID }),
        DEF_ID,
      );
      expect(result.id).toBe(DEF_ID);
      expect(result.code).toBe('size');
      expect(result.createdAt).toBe('2026-01-15T08:00:00.000Z');
      expect(result.updatedAt).toBe('2026-01-15T08:00:00.000Z');
    });

    it('404 avec code attributes.definition_not_found', async () => {
      h.repo.findDefinitionById.mockResolvedValue(null);

      try {
        await h.service.findDefinitionById(ctx, 'ghost');
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        const res = (err as NotFoundException).getResponse() as Record<
          string,
          unknown
        >;
        expect(res.code).toBe('attributes.definition_not_found');
        expect(res.status).toBe(404);
      }
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listDefinitions
  // ──────────────────────────────────────────────────────────────────────

  describe('listDefinitions', () => {
    it('happy path : items mappés + nextCursor', async () => {
      h.repo.listDefinitions.mockResolvedValue({
        rows: [
          makeDefinition(),
          makeDefinition({ id: 'def-2', code: 'color' }),
        ],
        nextCursor: 'cursor-abc',
      });

      const result = await h.service.listDefinitions(ctx, { limit: 50 });

      expect(h.repo.listDefinitions).toHaveBeenCalledWith(expect.anything(), {
        limit: 50,
      });
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe('cursor-abc');
    });

    it('vide : items=[] nextCursor=null', async () => {
      h.repo.listDefinitions.mockResolvedValue({ rows: [], nextCursor: null });

      const result = await h.service.listDefinitions(ctx, { limit: 50 });

      expect(result.items).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // createDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('createDefinition', () => {
    const dto: CreateAttributeDefinitionDto = {
      code: 'size',
      name: 'Taille',
      valueType: 'select',
      possibleValues: ['S', 'M', 'L'],
    };

    it('happy path : délègue au repo avec organizationId', async () => {
      h.repo.createDefinition.mockResolvedValue(makeDefinition());

      const result = await h.service.createDefinition(ctx, dto);

      expect(h.repo.createDefinition).toHaveBeenCalledWith(
        expect.anything(),
        ORG_ID,
        dto,
      );
      expect(result.id).toBe(DEF_ID);
    });

    it('500 si organizationId absent (bug câblage)', async () => {
      const badCtx = {
        ...ctx,
        organizationId: null,
      } as unknown as RequestContext;
      await expect(h.service.createDefinition(badCtx, dto)).rejects.toThrow(
        InternalServerErrorException,
      );
      expect(h.repo.createDefinition).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // updateDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('updateDefinition', () => {
    it('happy path sans possibleValues : pas de fetch préalable', async () => {
      h.repo.updateDefinition.mockResolvedValue(
        makeDefinition({ name: 'Nouveau' }),
      );

      const dto: UpdateAttributeDefinitionDto = { name: 'Nouveau' };
      const result = await h.service.updateDefinition(ctx, DEF_ID, dto);

      expect(h.repo.findDefinitionById).not.toHaveBeenCalled();
      expect(h.repo.updateDefinition).toHaveBeenCalledWith(
        expect.anything(),
        DEF_ID,
        dto,
      );
      expect(result.name).toBe('Nouveau');
    });

    it('happy path avec possibleValues valides (select) : fetch + update', async () => {
      h.repo.findDefinitionById.mockResolvedValue(
        makeDefinition({ valueType: 'select', possibleValues: ['S', 'M'] }),
      );
      h.repo.updateDefinition.mockResolvedValue(
        makeDefinition({ possibleValues: ['XS', 'S', 'M', 'L', 'XL'] }),
      );

      const dto: UpdateAttributeDefinitionDto = {
        possibleValues: ['XS', 'S', 'M', 'L', 'XL'],
      };
      const result = await h.service.updateDefinition(ctx, DEF_ID, dto);

      expect(h.repo.findDefinitionById).toHaveBeenCalled();
      expect(h.repo.updateDefinition).toHaveBeenCalled();
      expect(result.possibleValues).toEqual(['XS', 'S', 'M', 'L', 'XL']);
    });

    it('422 possible_values_required : select sans valeurs', async () => {
      h.repo.findDefinitionById.mockResolvedValue(
        makeDefinition({ valueType: 'select' }),
      );

      try {
        await h.service.updateDefinition(ctx, DEF_ID, { possibleValues: null });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        const res = (
          err as UnprocessableEntityException
        ).getResponse() as Record<string, unknown>;
        expect(res.code).toBe('attributes.possible_values_required');
      }
      expect(h.repo.updateDefinition).not.toHaveBeenCalled();
    });

    it('422 possible_values_forbidden : text avec valeurs', async () => {
      h.repo.findDefinitionById.mockResolvedValue(
        makeDefinition({ valueType: 'text', possibleValues: null }),
      );

      try {
        await h.service.updateDefinition(ctx, DEF_ID, {
          possibleValues: ['a', 'b'],
        });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        const res = (
          err as UnprocessableEntityException
        ).getResponse() as Record<string, unknown>;
        expect(res.code).toBe('attributes.possible_values_forbidden');
      }
      expect(h.repo.updateDefinition).not.toHaveBeenCalled();
    });

    it('404 si la définition est introuvable (fetch préalable)', async () => {
      h.repo.findDefinitionById.mockResolvedValue(null);

      await expect(
        h.service.updateDefinition(ctx, 'ghost', {
          possibleValues: ['a'],
        }),
      ).rejects.toThrow(NotFoundException);
      expect(h.repo.updateDefinition).not.toHaveBeenCalled();
    });

    it('404 si la row a disparu entre fetch et update (race)', async () => {
      h.repo.findDefinitionById.mockResolvedValue(
        makeDefinition({ valueType: 'select', possibleValues: ['A'] }),
      );
      h.repo.updateDefinition.mockResolvedValue(null);

      await expect(
        h.service.updateDefinition(ctx, DEF_ID, {
          possibleValues: ['B'],
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // softDisableDefinition
  // ──────────────────────────────────────────────────────────────────────

  describe('softDisableDefinition', () => {
    it('happy path : retourne le DTO désactivé', async () => {
      h.repo.softDisableDefinition.mockResolvedValue(
        makeDefinition({ isActive: false }),
      );

      const result = await h.service.softDisableDefinition(ctx, DEF_ID);

      expect(result.isActive).toBe(false);
      expect(h.repo.findDefinitionById).not.toHaveBeenCalled();
    });

    it('404 si la row est introuvable (fetch null)', async () => {
      h.repo.softDisableDefinition.mockResolvedValue(null);
      h.repo.findDefinitionById.mockResolvedValue(null);

      await expect(
        h.service.softDisableDefinition(ctx, 'ghost'),
      ).rejects.toThrow(NotFoundException);
    });

    it('409 attributes.already_disabled si déjà désactivée', async () => {
      h.repo.softDisableDefinition.mockResolvedValue(null);
      h.repo.findDefinitionById.mockResolvedValue(
        makeDefinition({ isActive: false }),
      );

      try {
        await h.service.softDisableDefinition(ctx, DEF_ID);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(ConflictException);
        const res = (err as ConflictException).getResponse() as Record<
          string,
          unknown
        >;
        expect(res.code).toBe('attributes.already_disabled');
      }
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listValuesForItem
  // ──────────────────────────────────────────────────────────────────────

  describe('listValuesForItem', () => {
    it('happy path : items mappés', async () => {
      h.repo.listValuesForItem.mockResolvedValue([
        makeValueRow({ value: 'M' }),
        makeValueRow({ attributeDefinitionId: 'def-2', value: 'XL' }),
      ]);

      const result = await h.service.listValuesForItem(ctx, ITEM_ID);

      expect(h.repo.listValuesForItem).toHaveBeenCalledWith(
        expect.anything(),
        ITEM_ID,
      );
      expect(result.items).toHaveLength(2);
      expect(result.items[0].value).toBe('M');
    });

    it('vide : items=[]', async () => {
      h.repo.listValuesForItem.mockResolvedValue([]);
      const result = await h.service.listValuesForItem(ctx, ITEM_ID);
      expect(result.items).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // upsertValue
  // ──────────────────────────────────────────────────────────────────────

  describe('upsertValue', () => {
    function withDefinition(
      definition: AttributeDefinitionsRow,
      value: unknown,
    ): SetAttributeValueDto {
      h.repo.findDefinitionById.mockResolvedValue(definition);
      h.repo.upsertValue.mockResolvedValue(
        makeValueRow({ value: value as AttributeValuesRow['value'] }),
      );
      return { value: value as SetAttributeValueDto['value'] };
    }

    it('500 si organizationId absent', async () => {
      const badCtx = {
        ...ctx,
        organizationId: null,
      } as unknown as RequestContext;
      await expect(
        h.service.upsertValue(badCtx, ITEM_ID, DEF_ID, { value: 'M' }),
      ).rejects.toThrow(InternalServerErrorException);
      expect(h.repo.findDefinitionById).not.toHaveBeenCalled();
    });

    it('404 si définition introuvable', async () => {
      h.repo.findDefinitionById.mockResolvedValue(null);
      await expect(
        h.service.upsertValue(ctx, ITEM_ID, 'ghost', { value: 'M' }),
      ).rejects.toThrow(NotFoundException);
      expect(h.repo.upsertValue).not.toHaveBeenCalled();
    });

    // ── 6 happy paths (un par valueType) ──────────────────────────────

    it('happy text : string valide', async () => {
      const dto = withDefinition(makeDefinitionForType('text'), 'coton bio');
      const result = await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalledWith(
        expect.anything(),
        ORG_ID,
        ITEM_ID,
        DEF_ID,
        'coton bio',
      );
      expect(result.value).toBe('coton bio');
    });

    it('happy number : number fini', async () => {
      const dto = withDefinition(makeDefinitionForType('number'), 42.5);
      await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalledWith(
        expect.anything(),
        ORG_ID,
        ITEM_ID,
        DEF_ID,
        42.5,
      );
    });

    it('happy color : hex #RRGGBB', async () => {
      const dto = withDefinition(makeDefinitionForType('color'), '#2563eb');
      await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalled();
    });

    it('happy select : valeur dans possibleValues', async () => {
      const dto = withDefinition(
        makeDefinitionForType('select', ['S', 'M', 'L']),
        'M',
      );
      await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalled();
    });

    it('happy multiselect : array ⊆ possibleValues', async () => {
      const dto = withDefinition(
        makeDefinitionForType('multiselect', ['rouge', 'bleu', 'vert']),
        ['rouge', 'bleu'],
      );
      await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalled();
    });

    it('happy boolean : true/false', async () => {
      const dto = withDefinition(makeDefinitionForType('boolean'), true);
      await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
      expect(h.repo.upsertValue).toHaveBeenCalled();
    });

    // ── 422 — mismatches ──────────────────────────────────────────────

    it('422 text avec non-string (number)', async () => {
      const dto = withDefinition(makeDefinitionForType('text'), 42);
      try {
        await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_type_mismatch',
        });
      }
      expect(h.repo.upsertValue).not.toHaveBeenCalled();
    });

    it('422 number avec NaN', async () => {
      const dto = withDefinition(makeDefinitionForType('number'), NaN);
      await expect(
        h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('422 number avec Infinity', async () => {
      const dto = withDefinition(makeDefinitionForType('number'), Infinity);
      await expect(
        h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('422 color avec hex invalide', async () => {
      const dto = withDefinition(makeDefinitionForType('color'), '#FFF');
      try {
        await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
        expect.fail('should have thrown');
      } catch (err) {
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_type_mismatch',
        });
      }
    });

    it('422 select avec valeur hors possibleValues', async () => {
      const dto = withDefinition(
        makeDefinitionForType('select', ['S', 'M', 'L']),
        'XXL',
      );
      try {
        await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
        expect.fail('should have thrown');
      } catch (err) {
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_not_in_possible_values',
        });
      }
      expect(h.repo.upsertValue).not.toHaveBeenCalled();
    });

    it('422 multiselect avec valeur hors possibleValues', async () => {
      const dto = withDefinition(
        makeDefinitionForType('multiselect', ['rouge', 'bleu']),
        ['rouge', 'jaune'],
      );
      try {
        await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
        expect.fail('should have thrown');
      } catch (err) {
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_not_in_possible_values',
        });
      }
    });

    it('422 multiselect avec non-array', async () => {
      const dto = withDefinition(
        makeDefinitionForType('multiselect', ['a', 'b']),
        'a',
      );
      await expect(
        h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('422 boolean avec string', async () => {
      const dto = withDefinition(makeDefinitionForType('boolean'), 'true');
      await expect(
        h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('422 text trop long (> 500 chars)', async () => {
      const dto = withDefinition(
        makeDefinitionForType('text'),
        'a'.repeat(501),
      );
      try {
        await h.service.upsertValue(ctx, ITEM_ID, DEF_ID, dto);
        expect.fail('should have thrown');
      } catch (err) {
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_too_long',
        });
      }
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // deleteValue
  // ──────────────────────────────────────────────────────────────────────

  describe('deleteValue', () => {
    it('happy path : rien retourné (void)', async () => {
      h.repo.deleteValue.mockResolvedValue(true);

      const result = await h.service.deleteValue(ctx, ITEM_ID, DEF_ID);

      expect(result).toBeUndefined();
      expect(h.repo.deleteValue).toHaveBeenCalledWith(
        expect.anything(),
        ITEM_ID,
        DEF_ID,
      );
    });

    it('404 attributes.value_not_found si absente', async () => {
      h.repo.deleteValue.mockResolvedValue(false);

      try {
        await h.service.deleteValue(ctx, ITEM_ID, DEF_ID);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        const res = (err as NotFoundException).getResponse() as Record<
          string,
          unknown
        >;
        expect(res.code).toBe('attributes.value_not_found');
      }
    });
  });
});
