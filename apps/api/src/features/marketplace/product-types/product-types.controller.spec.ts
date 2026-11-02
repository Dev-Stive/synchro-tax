/**
 * Rôle : Tests unitaires du `ProductTypesController` — **2 endpoints
 * READ-ONLY** (aucun public-avec-auth, aucune écriture), table
 * GLOBALE `product_types`.
 *
 * ⚠️ **Périmètre — 2 endpoints (READ-ONLY, tous `@Public()`)** :
 *
 *    | Verbe | Route                                              | Méthode service  | Auth         |
 *    |---|---|---|---|
 *    | `GET`   | `/v1/marketplace/product-types`                   | `list`           | `@Public()`  |
 *    | `GET`   | `/v1/marketplace/product-types/:code`             | `findByCode`     | `@Public()`  |
 *
 * ⚠️ **Stratégie — instanciation directe** — `new ProductTypesController(mockSvc)`
 *    sans `Test.createTestingModule` ni `supertest`. Justification :
 *      - Les guards (`SessionGuard`, `OrganizationGuard`,
 *        `PermissionsGuard`) sont `APP_GUARD` globaux mais **no-op**
 *        sur `@Public()` — les tester ici dupliquerait leur couverture
 *        (et il n'y a rien à tester — pas de session).
 *      - Le pipe `ZodValidationPipe` est testé dans sa spec dédiée. Les
 *        queries passées ici sont déjà validées.
 *      - Aucune latence HTTP — les ~15 tests s'exécutent en < 50 ms.
 *
 * ⚠️ **Harness — 2 méthodes service mockées** :
 *
 *    | Méthode | Utilisé par |
 *    |---|---|
 *    | `list` | GET /product-types |
 *    | `findByCode` | GET /product-types/:code |
 *
 * ⚠️ **Couverture exhaustive — ~15 tests** :
 *
 *    **`list` (4 tests)** :
 *    - happy path (`{ items, total, limit, offset }` echo)
 *    - empty list (`items: []`, `total: 0`)
 *    - verify service called with (ctx, query) — passthrough strict
 *    - propage Error générique (DB crash)
 *
 *    **`findByCode` (3 tests)** :
 *    - happy path (DTO complet 8 champs)
 *    - verify service called with (ctx, code) — 2 args
 *    - propage NotFoundException (`product_types.not_found`)
 *
 *    **Metadata — `@Public()` + READ-ONLY (5 tests)** :
 *    - `list` : `@Public()` présent
 *    - `findByCode` : `@Public()` présent
 *    - aucune méthode n'a `@RequirePermission` (cohérent avec
 *      `@Public()` — permission fantôme sinon)
 *    - aucune méthode n'a `@UseGuards` local
 *    - pas de `@HttpCode(204)` ni `@HttpCode(201)` (les GET défaut 200)
 *
 *    **Anti-régression — READ-ONLY (3 tests)** :
 *    - exactement 2 méthodes publiques (`list` + `findByCode`)
 *    - n'expose PAS `create`
 *    - n'expose PAS `update` / `softDisable` / `delete`
 *
 * Dépend de :
 *   - `apps/api/src/features/marketplace/product-types/product-types.controller.ts`
 *   - `apps/api/src/features/marketplace/product-types/product-types.service.ts`
 *     (type seulement)
 *   - `apps/api/src/common/decorators/require-permission.decorator.ts`
 *     (`PERMISSION_METADATA_KEY` — pour vérifier l'ABSENCE de
 *     permission sur `@Public()`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (type `RequestContext`)
 *   - `vitest` (describe, it, expect, vi, beforeEach)
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0018_commerce_payroll`
 *   - `0021_rls_supabase_hardening`
 */

import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../../../common/decorators/require-permission.decorator';
import type {
  ListProductTypesResponseDto,
  ProductTypeResponse,
} from './product-types.dto';
import { ProductTypesController } from './product-types.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contexte `@Public()` (aucune session). Le `PublicGuard` a posé
 * `userId: null` + `organizationIds: []`. Le service `ProductTypes`
 * ignore ces valeurs (table globale, pas de RLS tenant).
 */
function makePublicCtx(): RequestContext {
  return {
    userId: null,
    organizationIds: [],
    organizationId: null,
    permissions: new Set(),
    user: null,
    sessionId: null,
    membershipId: null,
    correlationId: 'corr-product-types-uuid',
    rateLimitPolicy: null,
  };
}

/** Row `ProductTypeResponse` (8 champs). */
function makeProductType(
  overrides: Partial<ProductTypeResponse> = {},
): ProductTypeResponse {
  return {
    code: 'tshirt',
    label: 'T-shirt',
    scope: 'fashion',
    iconName: 'shirt',
    attributeHints: { color: 'color', size: 'select' },
    isActive: true,
    sortOrder: 10,
    createdAt: '2026-01-15T08:00:00.000Z',
    ...overrides,
  };
}

/** Réponse `ListProductTypesResponseDto` (items + total + limit + offset). */
function makeListResponse(
  overrides: Partial<ListProductTypesResponseDto> = {},
): ListProductTypesResponseDto {
  return {
    items: [makeProductType()],
    total: 1,
    limit: 20,
    offset: 0,
    ...overrides,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// HARNESS
// ══════════════════════════════════════════════════════════════════════════════

interface Harness {
  svc: {
    list: ReturnType<typeof vi.fn>;
    findByCode: ReturnType<typeof vi.fn>;
  };
  controller: ProductTypesController;
}

function createHarness(): Harness {
  const svc = {
    list: vi.fn(),
    findByCode: vi.fn(),
  };
  const controller = new ProductTypesController(svc as never);
  return { svc, controller };
}

// ══════════════════════════════════════════════════════════════════════════════
// SUITE
// ══════════════════════════════════════════════════════════════════════════════

describe('ProductTypesController', () => {
  let h: Harness;
  let ctx: RequestContext;

  beforeEach(() => {
    h = createHarness();
    ctx = makePublicCtx();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // list (GET /product-types)
  // ══════════════════════════════════════════════════════════════════════════

  describe('list', () => {
    it('happy path — items + total + limit + offset echo', async () => {
      const expected = makeListResponse({
        items: [
          makeProductType({ code: 'tshirt', sortOrder: 10 }),
          makeProductType({ code: 'sneaker', sortOrder: 20 }),
        ],
        total: 28,
        limit: 20,
        offset: 0,
      });
      h.svc.list.mockResolvedValue(expected);

      const result = await h.controller.list(ctx, {
        limit: 20,
        offset: 0,
      });

      expect(h.svc.list).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
      expect(result.items).toHaveLength(2);
      // `total` reflète le NOMBRE TOTAL de rows matchant (pas juste la page)
      expect(result.total).toBe(28);
      // `limit` + `offset` renvoyés en echo
      expect(result.limit).toBe(20);
      expect(result.offset).toBe(0);
      // Projection : 8 champs par type
      expect(Object.keys(result.items[0]).length).toBe(8);
    });

    it('empty list — items=[], total=0', async () => {
      h.svc.list.mockResolvedValue({
        items: [],
        total: 0,
        limit: 20,
        offset: 0,
      });

      const result = await h.controller.list(ctx, {
        limit: 20,
        offset: 0,
      });

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('verify service called with (ctx, query) — passthrough strict', async () => {
      h.svc.list.mockResolvedValue(makeListResponse());
      const query = {
        isActive: false as const,
        search: 'shirt',
        limit: 50,
        offset: 20,
      };

      await h.controller.list(ctx, query);

      // Références identiques (passthrough strict)
      expect(h.svc.list.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.list.mock.calls[0][1]).toBe(query);
    });

    it('propage Error générique (DB crash)', async () => {
      h.svc.list.mockRejectedValue(new Error('DB connection failed'));

      await expect(
        h.controller.list(ctx, { limit: 20, offset: 0 }),
      ).rejects.toThrow('DB connection failed');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // findByCode (GET /product-types/:code)
  // ══════════════════════════════════════════════════════════════════════════

  describe('findByCode', () => {
    it('happy path — retourne le DTO complet (8 champs)', async () => {
      const expected = makeProductType({ code: 'sneaker', label: 'Sneaker' });
      h.svc.findByCode.mockResolvedValue(expected);

      const result = await h.controller.findByCode(ctx, 'sneaker');

      expect(h.svc.findByCode).toHaveBeenCalledTimes(1);
      expect(result).toBe(expected);
      expect(result.code).toBe('sneaker');
      expect(result.label).toBe('Sneaker');
      // 8 champs exacts
      expect(Object.keys(result).length).toBe(8);
    });

    it('verify service called with (ctx, code) — 2 args + références', async () => {
      h.svc.findByCode.mockResolvedValue(makeProductType());

      await h.controller.findByCode(ctx, 'tshirt');

      expect(h.svc.findByCode.mock.calls[0].length).toBe(2);
      expect(h.svc.findByCode.mock.calls[0][0]).toBe(ctx);
      expect(h.svc.findByCode.mock.calls[0][1]).toBe('tshirt');
    });

    it('propage NotFoundException (product_types.not_found)', async () => {
      h.svc.findByCode.mockRejectedValue(
        new NotFoundException({
          code: 'product_types.not_found',
          message: 'Type de produit introuvable',
        }),
      );

      try {
        await h.controller.findByCode(ctx, 'unknown-code');
        expect.fail('should have thrown');
      } catch (err) {
        expect(err).toBeInstanceOf(NotFoundException);
        expect((err as NotFoundException).getResponse()).toMatchObject({
          code: 'product_types.not_found',
        });
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Metadata — @Public() + READ-ONLY
  // ══════════════════════════════════════════════════════════════════════════

  describe('metadata — @Public() + READ-ONLY', () => {
    it('list : @Public() présent', () => {
      const isPublic = Reflect.getMetadata(
        'isPublic',
        ProductTypesController.prototype.list,
      );
      expect(isPublic).toBeTruthy();
    });

    it('findByCode : @Public() présent', () => {
      const isPublic = Reflect.getMetadata(
        'isPublic',
        ProductTypesController.prototype.findByCode,
      );
      expect(isPublic).toBeTruthy();
    });

    it('aucune méthode n’a de @RequirePermission (cohérent avec @Public())', () => {
      const methods = ['list', 'findByCode'] as const;
      for (const m of methods) {
        const perm = Reflect.getMetadata(
          PERMISSION_METADATA_KEY,
          ProductTypesController.prototype[m],
        );
        // Un @Public() + @RequirePermission serait incohérent (guard
        // no-op sur public, permission fantôme).
        expect(perm).toBeUndefined();
      }
    });

    it('aucune méthode n’a de @UseGuards local (guards globaux)', () => {
      const methods = ['list', 'findByCode'] as const;
      for (const m of methods) {
        const guards = Reflect.getMetadata(
          'guards',
          ProductTypesController.prototype[m],
        );
        expect(guards).toBeUndefined();
      }
    });

    it('pas de @HttpCode explicite (GET défaut 200)', () => {
      const methods = ['list', 'findByCode'] as const;
      for (const m of methods) {
        const httpCode = Reflect.getMetadata(
          '__httpCode__',
          ProductTypesController.prototype[m],
        );
        // GET → 200 par défaut NestJS. Aucun override nécessaire.
        expect(httpCode).toBeUndefined();
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // Anti-régression — READ-ONLY strict
  // ══════════════════════════════════════════════════════════════════════════

  describe('anti-régression — READ-ONLY', () => {
    it('expose exactement 2 méthodes publiques (list, findByCode)', () => {
      const proto = Object.getOwnPropertyNames(
        ProductTypesController.prototype,
      ).filter((n) => n !== 'constructor');
      expect(proto.sort()).toEqual(['findByCode', 'list']);
    });

    it('n’expose PAS create (service read-only + REVOKE DB)', () => {
      expect(
        (h.controller as unknown as Record<string, unknown>).create,
      ).toBeUndefined();
    });

    it('n’expose PAS update / softDisable / delete (service read-only + REVOKE DB)', () => {
      const forbidden = ['update', 'softDisable', 'delete'];
      for (const m of forbidden) {
        expect(
          (h.controller as unknown as Record<string, unknown>)[m],
        ).toBeUndefined();
      }
    });
  });
});
