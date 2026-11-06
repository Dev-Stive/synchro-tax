/**
 * Rôle : Tests unitaires du `AttributesController` — **8 endpoints**
 * consolidés (5 définitions + 3 valeurs), tous org-scoped.
 *
 * ⚠️ **Périmètre — 8 endpoints (aucun public)** :
 *
 *    | Verbe  | Route                                                    | Méthode service             | Permission          |
 *    |---|---|---|---|
 *    | `GET`    | `/v1/marketplace/attribute-definitions`                  | `listDefinitions`          | `marketplace.read` |
 *    | `GET`    | `/v1/marketplace/attribute-definitions/:id`              | `findDefinitionById`       | `marketplace.read` |
 *    | `POST`   | `/v1/marketplace/attribute-definitions`                  | `createDefinition`         | `marketplace.write`|
 *    | `PATCH`  | `/v1/marketplace/attribute-definitions/:id`              | `updateDefinition`         | `marketplace.write`|
 *    | `DELETE` | `/v1/marketplace/attribute-definitions/:id`              | `softDisableDefinition`    | `marketplace.write`|
 *    | `GET`    | `/v1/marketplace/catalog-items/:itemId/attributes`       | `listValuesForItem`        | `marketplace.read` |
 *    | `PUT`    | `/v1/marketplace/catalog-items/:itemId/attributes/:definitionId` | `upsertValue`      | `marketplace.write`|
 *    | `DELETE` | `/v1/marketplace/catalog-items/:itemId/attributes/:definitionId` | `deleteValue`      | `marketplace.write`|
 *
 * ⚠️ **Stratégie — instanciation directe** — `new AttributesController(mockSvc)`
 *    sans passer par `Test.createTestingModule` ni `supertest`. Justification :
 *      - Les guards (`SessionGuard`, `OrganizationGuard`,
 *        `PermissionsGuard`) sont `APP_GUARD` globaux — les tester ici
 *        dupliquerait leur couverture.
 *      - Les pipes (`ZodValidationPipe`, `ParseUUIDPipe`) sont testés
 *        dans leurs specs dédiées. Les bodies/queries passés ici sont
 *        **déjà validés**.
 *      - Aucune latence HTTP — les ~50 tests s'exécutent en < 100 ms.
 *
 * ⚠️ **Harness — 8 méthodes service mockées** (une par endpoint) :
 *
 *    | Méthode | Utilisé par |
 *    |---|---|
 *    | `listDefinitions` | GET /attribute-definitions |
 *    | `findDefinitionById` | GET /attribute-definitions/:id |
 *    | `createDefinition` | POST /attribute-definitions |
 *    | `updateDefinition` | PATCH /attribute-definitions/:id |
 *    | `softDisableDefinition` | DELETE /attribute-definitions/:id |
 *    | `listValuesForItem` | GET /catalog-items/:itemId/attributes |
 *    | `upsertValue` | PUT /catalog-items/:itemId/attributes/:definitionId |
 *    | `deleteValue` | DELETE /catalog-items/:itemId/attributes/:definitionId |
 *
 * ⚠️ **Couverture exhaustive — ~50 tests** :
 *
 *    **`listDefinitions` (4 tests)** :
 *    - happy path (items mappés + nextCursor)
 *    - empty list (`items: []`, `nextCursor: null`)
 *    - verify service called with (ctx, query) — passthrough strict
 *    - propage Error générique
 *
 *    **`findDefinitionById` (3 tests)** :
 *    - happy path
 *    - verify service called with (ctx, id) — 2 args
 *    - propage NotFoundException (`attributes.definition_not_found`)
 *
 *    **`createDefinition` (5 tests)** :
 *    - happy path (retourne le DTO créé)
 *    - verify service called with (ctx, body) — 2 args
 *    - propage ConflictException (code taken 23505)
 *    - propage BadRequestException (Zod validation)
 *    - propage ForbiddenException (permission absente)
 *
 *    **`updateDefinition` (6 tests)** :
 *    - happy path
 *    - verify service called with (ctx, id, body) — 3 args
 *    - propage NotFoundException
 *    - propage UnprocessableEntityException (possible_values_required)
 *    - propage UnprocessableEntityException (possible_values_forbidden)
 *    - propage ConflictException (code taken)
 *
 *    **`softDisableDefinition` (4 tests)** :
 *    - happy path (retourne le DTO désactivé)
 *    - verify service called with (ctx, id) — 2 args
 *    - propage NotFoundException
 *    - propage ConflictException (`attributes.already_disabled`)
 *
 *    **`listValuesForItem` (4 tests)** :
 *    - happy path (items mappés)
 *    - empty list (item existe, aucune valeur)
 *    - verify service called with (ctx, catalogItemId) — 2 args
 *    - passthrough strict de `catalogItemId`
 *
 *    **`upsertValue` (7 tests)** :
 *    - happy path (retourne le DTO upserted)
 *    - verify service called with (ctx, itemId, defId, body) — 4 args
 *    - propage NotFoundException (définition introuvable)
 *    - propage ConflictException (FK invalide 23503)
 *    - propage UnprocessableEntityException (value_type_mismatch)
 *    - propage UnprocessableEntityException (value_not_in_possible_values)
 *    - propage InternalServerErrorException (orgId manquant — bug câblage)
 *
 *    **`deleteValue` (4 tests)** :
 *    - happy path → void (204 côté HTTP)
 *    - verify service called with (ctx, itemId, defId) — 3 args
 *    - propage NotFoundException (`attributes.value_not_found`)
 *    - passthrough strict des 2 UUIDs
 *
 *    **Metadata — routing + guards + http code (8 tests)** :
 *    - 8 endpoints : permissions correctes (READ vs WRITE)
 *    - `deleteValue` : `@HttpCode(204)` explicite
 *    - Aucun endpoint n'est `@Public()`
 *
 *    **Anti-régression (3 tests)** :
 *    - Aucune méthode n'a de `@UseGuards` local
 *    - Aucune méthode n'est `@Public()`
 *    - Toutes les méthodes ont `@RequirePermission`
 *
 * Dépend de :
 *   - `apps/api/src/features/marketplace/attributes/attributes.controller.ts`
 *   - `apps/api/src/features/marketplace/attributes/attributes.service.ts`
 *     (type seulement)
 *   - `apps/api/src/common/decorators/require-permission.decorator.ts`
 *     (`PERMISSION_METADATA_KEY`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (type `RequestContext`)
 *   - `vitest` (describe, it, expect, vi, beforeEach)
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll`
 *   - `0024_organization_marketplace`
 */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import type {
  AttributeDefinitionResponse,
  AttributeValueResponse,
  CreateAttributeDefinitionDto,
  ListAttributeDefinitionsResponseDto,
  ListAttributeValuesForItemResponseDto,
  SetAttributeValueDto,
  UpdateAttributeDefinitionDto,
} from './attributes.dto';
import { AttributesController } from './attributes.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const DEF_ID = '33333333-3333-4333-8333-333333333333';
const ITEM_ID = '44444444-4444-4444-8444-444444444444';

/** Contexte admin org-scoped (3 guards globaux auront posé ces valeurs). */
function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: USER_ID,
    organizationId: ORG_ID,
    organizationIds: [ORG_ID],
    permissions: new Set(['marketplace.read', 'marketplace.write']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: 'membership-uuid',
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

/** Row définition complète (`AttributeDefinitionResponse`) — 11 champs. */
function makeDefinition(
  overrides: Partial<AttributeDefinitionResponse> = {},
): AttributeDefinitionResponse {
  return {
    id: DEF_ID,
    organizationId: ORG_ID,
    code: 'color',
    name: 'Couleur',
    valueType: 'color',
    possibleValues: null,
    isRequired: false,
    sortOrder: 10,
    isActive: true,
    createdAt: '2026-01-15T08:00:00.000Z',
    updatedAt: '2026-06-15T12:00:00.000Z',
    ...overrides,
  };
}

/** Row valeur complète (`AttributeValueResponse`) — 4 champs. */
function makeValue(
  overrides: Partial<AttributeValueResponse> = {},
): AttributeValueResponse {
  return {
    catalogItemId: ITEM_ID,
    attributeDefinitionId: DEF_ID,
    organizationId: ORG_ID,
    value: '#000000',
    ...overrides,
  };
}

/** Réponse paginée de `GET /attribute-definitions`. */
function makeDefinitionListResponse(
  overrides: Partial<ListAttributeDefinitionsResponseDto> = {},
): ListAttributeDefinitionsResponseDto {
  return {
    items: [makeDefinition()],
    nextCursor: null,
    ...overrides,
  };
}

/** Réponse de `GET /catalog-items/:itemId/attributes`. */
function makeValueListResponse(
  overrides: Partial<ListAttributeValuesForItemResponseDto> = {},
): ListAttributeValuesForItemResponseDto {
  return {
    items: [makeValue()],
    ...overrides,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// HARNESS
// ══════════════════════════════════════════════════════════════════════════════

interface Harness {
  svc: {
    listDefinitions: ReturnType<typeof vi.fn>;
    findDefinitionById: ReturnType<typeof vi.fn>;
    createDefinition: ReturnType<typeof vi.fn>;
    updateDefinition: ReturnType<typeof vi.fn>;
    softDisableDefinition: ReturnType<typeof vi.fn>;
    listValuesForItem: ReturnType<typeof vi.fn>;
    upsertValue: ReturnType<typeof vi.fn>;
    deleteValue: ReturnType<typeof vi.fn>;
  };
  controller: AttributesController;
}

function createHarness(): Harness {
  const svc = {
    listDefinitions: vi.fn(),
    findDefinitionById: vi.fn(),
    createDefinition: vi.fn(),
    updateDefinition: vi.fn(),
    softDisableDefinition: vi.fn(),
    listValuesForItem: vi.fn(),
    upsertValue: vi.fn(),
    deleteValue: vi.fn(),
  };
  const controller = new AttributesController(svc as never);
  return { svc, controller };
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE
// ══════════════════════════════════════════════════════════════════════════════

describe('AttributesController', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makeCtx();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — listDefinitions
  // ══════════════════════════════════════════════════════════════════════════

  describe('listDefinitions', () => {
    it('happy path — items mappés + nextCursor', async () => {
      const expected = makeDefinitionListResponse({
        items: [makeDefinition(), makeDefinition({ id: 'def-2' })],
        nextCursor: 'cursor-abc',
      });
      h.svc.listDefinitions.mockResolvedValue(expected);

      const result = await h.controller.listDefinitions(ctx, { limit: 50 });

      expect(h.svc.listDefinitions).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe('cursor-abc');
      // Projection : 11 champs par définition
      expect(Object.keys(result.items[0]).length).toBe(11);
    });

    it('empty list — items=[], nextCursor=null', async () => {
      h.svc.listDefinitions.mockResolvedValue({
        items: [],
        nextCursor: null,
      });

      const result = await h.controller.listDefinitions(ctx, { limit: 50 });

      expect(result.items).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });

    it('verify service called with (ctx, query) — passthrough strict', async () => {
      h.svc.listDefinitions.mockResolvedValue(makeDefinitionListResponse());
      const query = {
        valueType: 'color' as const,
        isActive: true,
        search: 'couleur',
        limit: 100,
      };

      await h.controller.listDefinitions(ctx, query);

      expect(h.svc.listDefinitions.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.listDefinitions.mock.calls[0][1]).toBe(query);
    });

    it('propage Error générique (DB crash)', async () => {
      h.svc.listDefinitions.mockRejectedValue(
        new Error('DB connection failed'),
      );

      await expect(
        h.controller.listDefinitions(ctx, { limit: 50 }),
      ).rejects.toThrow('DB connection failed');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — findDefinitionById
  // ══════════════════════════════════════════════════════════════════════════

  describe('findDefinitionById', () => {
    it('happy path — retourne le DTO complet', async () => {
      const expected = makeDefinition();
      h.svc.findDefinitionById.mockResolvedValue(expected);

      const result = await h.controller.findDefinitionById(ctx, DEF_ID);

      expect(h.svc.findDefinitionById).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
      expect(result.id).toBe(DEF_ID);
    });

    it('verify service called with (ctx, id) — 2 args + références', async () => {
      h.svc.findDefinitionById.mockResolvedValue(makeDefinition());

      await h.controller.findDefinitionById(ctx, DEF_ID);

      expect(h.svc.findDefinitionById.mock.calls[0].length).toBe(2);
      expect(h.svc.findDefinitionById.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.findDefinitionById.mock.calls[0][1]).toBe(DEF_ID);
    });

    it('propage NotFoundException (attributes.definition_not_found)', async () => {
      h.svc.findDefinitionById.mockRejectedValue(
        new NotFoundException({
          code: 'attributes.definition_not_found',
          message: 'Définition introuvable',
        }),
      );

      try {
        await h.controller.findDefinitionById(ctx, 'ghost');
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        expect((err as NotFoundException).getResponse()).toMatchObject({
          code: 'attributes.definition_not_found',
        });
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — createDefinition
  // ══════════════════════════════════════════════════════════════════════════

  describe('createDefinition', () => {
    const body: CreateAttributeDefinitionDto = {
      code: 'color',
      name: 'Couleur',
      valueType: 'color',
    };

    it('happy path — retourne le DTO créé', async () => {
      const expected = makeDefinition();
      h.svc.createDefinition.mockResolvedValue(expected);

      const result = await h.controller.createDefinition(ctx, body);

      expect(h.svc.createDefinition).toHaveBeenCalledTimes(1);
      expect(result.id).toBe(DEF_ID);
      expect(result.code).toBe('color');
    });

    it('verify service called with (ctx, body) — 2 args + références', async () => {
      h.svc.createDefinition.mockResolvedValue(makeDefinition());

      await h.controller.createDefinition(ctx, body);

      expect(h.svc.createDefinition.mock.calls[0].length).toBe(2);
      expect(h.svc.createDefinition.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.createDefinition.mock.calls[0][1]).toBe(body);
    });

    it('propage ConflictException (code taken 23505)', async () => {
      h.svc.createDefinition.mockRejectedValue(
        new ConflictException({
          code: 'attributes.code_taken',
          message: 'Code déjà utilisé',
        }),
      );

      await expect(h.controller.createDefinition(ctx, body)).rejects.toThrow(
        ConflictException,
      );
    });

    it('propage BadRequestException (Zod validation)', async () => {
      h.svc.createDefinition.mockRejectedValue(
        new BadRequestException('VALIDATION_ERROR'),
      );

      await expect(h.controller.createDefinition(ctx, body)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('propage ForbiddenException (permission absente)', async () => {
      h.svc.createDefinition.mockRejectedValue(
        new ForbiddenException('marketplace.write absente'),
      );

      await expect(h.controller.createDefinition(ctx, body)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — updateDefinition
  // ══════════════════════════════════════════════════════════════════════════

  describe('updateDefinition', () => {
    const body: UpdateAttributeDefinitionDto = {
      name: 'Couleur (nouveau)',
    };

    it('happy path — retourne le DTO mis à jour', async () => {
      const expected = makeDefinition({ name: 'Couleur (nouveau)' });
      h.svc.updateDefinition.mockResolvedValue(expected);

      const result = await h.controller.updateDefinition(ctx, DEF_ID, body);

      expect(h.svc.updateDefinition).toHaveBeenCalledTimes(1);
      expect(result.name).toBe('Couleur (nouveau)');
    });

    it('verify service called with (ctx, id, body) — 3 args + références', async () => {
      h.svc.updateDefinition.mockResolvedValue(makeDefinition());

      await h.controller.updateDefinition(ctx, DEF_ID, body);

      expect(h.svc.updateDefinition.mock.calls[0].length).toBe(3);
      expect(h.svc.updateDefinition.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.updateDefinition.mock.calls[0][1]).toBe(DEF_ID);
      expect(h.svc.updateDefinition.mock.calls[0][2]).toBe(body);
    });

    it('propage NotFoundException (définition introuvable)', async () => {
      h.svc.updateDefinition.mockRejectedValue(
        new NotFoundException({
          code: 'attributes.definition_not_found',
          message: 'Définition introuvable',
        }),
      );

      await expect(
        h.controller.updateDefinition(ctx, 'ghost', body),
      ).rejects.toThrow(NotFoundException);
    });

    it('propage UnprocessableEntityException (possible_values_required)', async () => {
      h.svc.updateDefinition.mockRejectedValue(
        new UnprocessableEntityException({
          code: 'attributes.possible_values_required',
          message: 'possibleValues requis pour select/multiselect',
        }),
      );

      try {
        await h.controller.updateDefinition(ctx, DEF_ID, {
          possibleValues: null,
        });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.possible_values_required',
        });
      }
    });

    it('propage UnprocessableEntityException (possible_values_forbidden)', async () => {
      h.svc.updateDefinition.mockRejectedValue(
        new UnprocessableEntityException({
          code: 'attributes.possible_values_forbidden',
          message: 'possibleValues interdits pour ce type',
        }),
      );

      try {
        await h.controller.updateDefinition(ctx, DEF_ID, {
          possibleValues: ['a', 'b'],
        });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.possible_values_forbidden',
        });
      }
    });

    it('propage ConflictException (code taken 23505)', async () => {
      h.svc.updateDefinition.mockRejectedValue(
        new ConflictException({
          code: 'attributes.code_taken',
          message: 'Code déjà utilisé',
        }),
      );

      await expect(
        h.controller.updateDefinition(ctx, DEF_ID, { name: 'X' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // DÉFINITIONS — softDisableDefinition
  // ══════════════════════════════════════════════════════════════════════════

  describe('softDisableDefinition', () => {
    it('happy path — retourne le DTO désactivé', async () => {
      const expected = makeDefinition({ isActive: false });
      h.svc.softDisableDefinition.mockResolvedValue(expected);

      const result = await h.controller.softDisableDefinition(ctx, DEF_ID);

      expect(h.svc.softDisableDefinition).toHaveBeenCalledTimes(1);
      expect(result.isActive).toBe(false);
    });

    it('verify service called with (ctx, id) — 2 args + références', async () => {
      h.svc.softDisableDefinition.mockResolvedValue(
        makeDefinition({ isActive: false }),
      );

      await h.controller.softDisableDefinition(ctx, DEF_ID);

      expect(h.svc.softDisableDefinition.mock.calls[0].length).toBe(2);
      expect(h.svc.softDisableDefinition.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.softDisableDefinition.mock.calls[0][1]).toBe(DEF_ID);
    });

    it('propage NotFoundException (définition introuvable)', async () => {
      h.svc.softDisableDefinition.mockRejectedValue(
        new NotFoundException({
          code: 'attributes.definition_not_found',
          message: 'Définition introuvable',
        }),
      );

      await expect(
        h.controller.softDisableDefinition(ctx, 'ghost'),
      ).rejects.toThrow(NotFoundException);
    });

    it('propage ConflictException (attributes.already_disabled)', async () => {
      h.svc.softDisableDefinition.mockRejectedValue(
        new ConflictException({
          code: 'attributes.already_disabled',
          message: 'Déjà désactivée',
        }),
      );

      try {
        await h.controller.softDisableDefinition(ctx, DEF_ID);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(ConflictException);
        expect((err as ConflictException).getResponse()).toMatchObject({
          code: 'attributes.already_disabled',
        });
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — listValuesForItem
  // ══════════════════════════════════════════════════════════════════════════

  describe('listValuesForItem', () => {
    it('happy path — items mappés (aucune pagination)', async () => {
      const expected = makeValueListResponse({
        items: [
          makeValue({ value: '#000000' }),
          makeValue({ attributeDefinitionId: 'def-2', value: 'M' }),
        ],
      });
      h.svc.listValuesForItem.mockResolvedValue(expected);

      const result = await h.controller.listValuesForItem(ctx, ITEM_ID);

      expect(h.svc.listValuesForItem).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
      expect(result.items).toHaveLength(2);
      // Projection : 4 champs par valeur
      expect(Object.keys(result.items[0]).length).toBe(4);
    });

    it('empty list — items=[] (article sans attributs)', async () => {
      h.svc.listValuesForItem.mockResolvedValue({ items: [] });

      const result = await h.controller.listValuesForItem(ctx, ITEM_ID);

      expect(result.items).toEqual([]);
    });

    it('verify service called with (ctx, catalogItemId) — 2 args', async () => {
      h.svc.listValuesForItem.mockResolvedValue(makeValueListResponse());

      await h.controller.listValuesForItem(ctx, ITEM_ID);

      expect(h.svc.listValuesForItem.mock.calls[0].length).toBe(2);
      expect(h.svc.listValuesForItem.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.listValuesForItem.mock.calls[0][1]).toBe(ITEM_ID);
    });

    it('passthrough strict de `catalogItemId`', async () => {
      h.svc.listValuesForItem.mockResolvedValue(makeValueListResponse());
      const customItemId = '00000000-0000-4000-8000-000000000aaa';

      await h.controller.listValuesForItem(ctx, customItemId);

      expect(h.svc.listValuesForItem.mock.calls[0][1]).toBe(customItemId);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — upsertValue
  // ══════════════════════════════════════════════════════════════════════════

  describe('upsertValue', () => {
    const body: SetAttributeValueDto = { value: '#FF0000' };

    it('happy path — retourne le DTO upserted', async () => {
      const expected = makeValue({ value: '#FF0000' });
      h.svc.upsertValue.mockResolvedValue(expected);

      const result = await h.controller.upsertValue(ctx, ITEM_ID, DEF_ID, body);

      expect(h.svc.upsertValue).toHaveBeenCalledTimes(1);
      expect(result.value).toBe('#FF0000');
      expect(result.catalogItemId).toBe(ITEM_ID);
    });

    it('verify service called with (ctx, itemId, defId, body) — 4 args', async () => {
      h.svc.upsertValue.mockResolvedValue(makeValue());

      await h.controller.upsertValue(ctx, ITEM_ID, DEF_ID, body);

      expect(h.svc.upsertValue.mock.calls[0].length).toBe(4);
      expect(h.svc.upsertValue.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.upsertValue.mock.calls[0][1]).toBe(ITEM_ID);
      expect(h.svc.upsertValue.mock.calls[0][2]).toBe(DEF_ID);
      expect(h.svc.upsertValue.mock.calls[0][3]).toBe(body);
    });

    it('propage NotFoundException (définition introuvable)', async () => {
      h.svc.upsertValue.mockRejectedValue(
        new NotFoundException({
          code: 'attributes.definition_not_found',
          message: 'Définition introuvable',
        }),
      );

      try {
        await h.controller.upsertValue(ctx, ITEM_ID, 'ghost', body);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        expect((err as NotFoundException).getResponse()).toMatchObject({
          code: 'attributes.definition_not_found',
        });
      }
    });

    it('propage ConflictException (FK catalog_items invalide 23503)', async () => {
      h.svc.upsertValue.mockRejectedValue(
        new ConflictException({
          code: 'catalog_items.not_found',
          message: 'Article introuvable',
        }),
      );

      await expect(
        h.controller.upsertValue(ctx, 'ghost-item', DEF_ID, body),
      ).rejects.toThrow(ConflictException);
    });

    it('propage UnprocessableEntityException (value_type_mismatch)', async () => {
      h.svc.upsertValue.mockRejectedValue(
        new UnprocessableEntityException({
          code: 'attributes.value_type_mismatch',
          message: 'Valeur incompatible avec le type',
        }),
      );

      try {
        await h.controller.upsertValue(ctx, ITEM_ID, DEF_ID, {
          value: 42,
        });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_type_mismatch',
        });
      }
    });

    it('propage UnprocessableEntityException (value_not_in_possible_values)', async () => {
      h.svc.upsertValue.mockRejectedValue(
        new UnprocessableEntityException({
          code: 'attributes.value_not_in_possible_values',
          message: 'Valeur absente des possibleValues',
        }),
      );

      try {
        await h.controller.upsertValue(ctx, ITEM_ID, DEF_ID, {
          value: 'inconnu',
        });
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(UnprocessableEntityException);
        expect(
          (err as UnprocessableEntityException).getResponse(),
        ).toMatchObject({
          code: 'attributes.value_not_in_possible_values',
        });
      }
    });

    it('propage InternalServerErrorException (orgId manquant — bug câblage)', async () => {
      h.svc.upsertValue.mockRejectedValue(
        new InternalServerErrorException(
          'AttributesService : organizationId manquant',
        ),
      );

      const badCtx = { ...ctx, organizationId: null };

      await expect(
        h.controller.upsertValue(badCtx, ITEM_ID, DEF_ID, body),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // VALEURS — deleteValue
  // ══════════════════════════════════════════════════════════════════════════

  describe('deleteValue', () => {
    it('happy path — retourne void (204 côté HTTP)', async () => {
      h.svc.deleteValue.mockResolvedValue(undefined);

      const result = await h.controller.deleteValue(ctx, ITEM_ID, DEF_ID);

      expect(h.svc.deleteValue).toHaveBeenCalledTimes(1);
      expect(result).toBeUndefined();
    });

    it('verify service called with (ctx, itemId, defId) — 3 args', async () => {
      h.svc.deleteValue.mockResolvedValue(undefined);

      await h.controller.deleteValue(ctx, ITEM_ID, DEF_ID);

      expect(h.svc.deleteValue.mock.calls[0].length).toBe(3);
      expect(h.svc.deleteValue.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.deleteValue.mock.calls[0][1]).toBe(ITEM_ID);
      expect(h.svc.deleteValue.mock.calls[0][2]).toBe(DEF_ID);
    });

    it('propage NotFoundException (attributes.value_not_found)', async () => {
      h.svc.deleteValue.mockRejectedValue(
        new NotFoundException({
          code: 'attributes.value_not_found',
          message: 'Valeur introuvable',
        }),
      );

      try {
        await h.controller.deleteValue(ctx, ITEM_ID, DEF_ID);
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        expect((err as NotFoundException).getResponse()).toMatchObject({
          code: 'attributes.value_not_found',
        });
      }
    });

    it('passthrough strict des 2 UUIDs', async () => {
      h.svc.deleteValue.mockResolvedValue(undefined);
      const customItemId = '00000000-0000-4000-8000-000000000bbb';
      const customDefId = '00000000-0000-4000-8000-000000000ccc';

      await h.controller.deleteValue(ctx, customItemId, customDefId);

      expect(h.svc.deleteValue.mock.calls[0][1]).toBe(customItemId);
      expect(h.svc.deleteValue.mock.calls[0][2]).toBe(customDefId);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Metadata — permissions + http code
  // ══════════════════════════════════════════════════════════════════════════

  describe('metadata — @RequirePermission + @HttpCode', () => {
    it('listDefinitions : @RequirePermission(marketplace.read)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.listDefinitions,
      );
      expect(perm).toEqual(['marketplace.read']);
    });

    it('findDefinitionById : @RequirePermission(marketplace.read)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.findDefinitionById,
      );
      expect(perm).toEqual(['marketplace.read']);
    });

    it('createDefinition : @RequirePermission(marketplace.write)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.createDefinition,
      );
      expect(perm).toEqual(['marketplace.write']);
    });

    it('updateDefinition : @RequirePermission(marketplace.write)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.updateDefinition,
      );
      expect(perm).toEqual(['marketplace.write']);
    });

    it('softDisableDefinition : @RequirePermission(marketplace.write)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.softDisableDefinition,
      );
      expect(perm).toEqual(['marketplace.write']);
    });

    it('listValuesForItem : @RequirePermission(marketplace.read)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.listValuesForItem,
      );
      expect(perm).toEqual(['marketplace.read']);
    });

    it('upsertValue : @RequirePermission(marketplace.write)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.upsertValue,
      );
      expect(perm).toEqual(['marketplace.write']);
    });

    it('deleteValue : @RequirePermission(marketplace.write) + @HttpCode(204)', () => {
      const perm = Reflect.getMetadata(
        PERMISSION_METADATA_KEY,
        AttributesController.prototype.deleteValue,
      );
      expect(perm).toEqual(['marketplace.write']);

      const httpCode = Reflect.getMetadata(
        '__httpCode__',
        AttributesController.prototype.deleteValue,
      );
      expect(httpCode).toBe(204);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Anti-régression
  // ══════════════════════════════════════════════════════════════════════════

  describe('anti-régression', () => {
    const allMethods = [
      'listDefinitions',
      'findDefinitionById',
      'createDefinition',
      'updateDefinition',
      'softDisableDefinition',
      'listValuesForItem',
      'upsertValue',
      'deleteValue',
    ] as const;

    it('aucune méthode n’a de @UseGuards local (guards globaux)', () => {
      for (const m of allMethods) {
        const guards = Reflect.getMetadata(
          'guards',
          AttributesController.prototype[m],
        );
        expect(guards).toBeUndefined();
      }
    });

    it('aucune méthode n’est @Public() — les attributs sont admin-only', () => {
      for (const m of allMethods) {
        const isPublic = Reflect.getMetadata(
          'isPublic',
          AttributesController.prototype[m],
        );
        expect(isPublic).toBeUndefined();
      }
    });

    it('toutes les méthodes ont @RequirePermission (pas de route non protégée)', () => {
      for (const m of allMethods) {
        const perm = Reflect.getMetadata(
          PERMISSION_METADATA_KEY,
          AttributesController.prototype[m],
        );
        expect(perm).toBeDefined();
        expect(Array.isArray(perm)).toBe(true);
        expect((perm as string[]).length).toBeGreaterThan(0);
      }
    });
  });
});
