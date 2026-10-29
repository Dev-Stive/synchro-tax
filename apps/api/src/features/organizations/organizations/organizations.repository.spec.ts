/**
 * Rôle : Tests unitaires de `OrganizationsRepository`. Le
 * `TenantContextRunner` est mocké — aucune connexion DB, aucun réseau.
 *
 * Stratégie :
 *   - Un **harness** capture chaque `q.query(sql, params)` (mode tenant
 *     et mode system) et enregistre la requête + les params.
 *   - Chaque test enfile les rows à retourner via `respondWith(...)`,
 *     puis vérifie (a) le SQL construit, (b) les params envoyés,
 *     (c) le retour mappé.
 *   - Les erreurs PG (23505, 23P01) ne sont pas testées ici — elles
 *     remontent au service (couvertes en tests d'intégration).
 *
 * Couverture exhaustive :
 *   - `findById` : happy, absent
 *   - `findByIdSystem` : bypass RLS vérifié (runAsSystem vs run),
 *     happy, absent
 *   - `findBySlug` : happy, absent, filtre `closed_at IS NULL` présent
 *   - `list` : tous les filtres (kind, verificationStatus, countryCode,
 *     q, includeClosed, cursor), pagination `limit+1`, `nextCursor`
 *   - `listStaffForUser` : jointure `organization_memberships`, happy,
 *     vide
 *   - `create` : happy (params ordonnés), throws si RETURNING vide,
 *     défauts `fiscalYearStartMonth`
 *   - `update` : patch partiel, whitelist stricte (champs non listés
 *     ignorés), patch vide → findById, null si org fermée
 *   - `updateBranding` : idem + slug nullable, thème JSONB
 *   - `setMarketplacePublished` : publish seul, + isFeatured, +
 *     sortOrder, tous combinés
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/organizations/organizations.repository.ts`
 *   - `vitest` (describe, it, expect, vi, beforeEach)
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TenantContext } from '../../../database/tenant-context';
import {
  OrganizationsRepository,
  type OrganizationsRow,
} from './organizations.repository';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS — contexte et row
// ══════════════════════════════════════════════════════════════════════════════

/** Contexte tenant minimal (org-scoped). */
function makeCtx(): TenantContext {
  return { userId: 'admin-uuid', organizationIds: ['org-uuid'] };
}

/** Row `organizations` par défaut — surchargée par test. */
function makeOrgRow(
  overrides: Partial<OrganizationsRow> = {},
): OrganizationsRow {
  return {
    id: 'org-uuid',
    kind: 'legal_entity',
    legalName: 'Acme SARL',
    tradeName: null,
    sector: null,
    countryCode: 'CM',
    region: null,
    city: null,
    address: null,
    baseCurrency: 'XAF',
    verificationStatus: 'to_complete',
    verifiedAt: null,
    requireDeclarationReview: false,
    createdBy: 'admin-uuid',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    closedAt: null,
    closedBy: null,
    closedReason: null,
    taxAuthorityId: null,
    taxCentreId: null,
    fiscalYearStartMonth: 1,
    accountPlanId: null,
    rowVersion: 1,
    slug: null,
    logoUrl: null,
    coverUrl: null,
    websiteUrl: null,
    contactEmail: null,
    contactPhone: null,
    shortDescription: null,
    longDescription: null,
    loginHeroText: null,
    loginBackgroundUrl: null,
    theme: {},
    isMarketplacePublic: false,
    isFeatured: false,
    sortOrder: 0,
    marketplacePublishedAt: null,
    ...overrides,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// HARNESS — capture SQL + params + queue de réponses
// ══════════════════════════════════════════════════════════════════════════════

interface Harness {
  runner: {
    run: ReturnType<typeof vi.fn>;
    runAsSystem: ReturnType<typeof vi.fn>;
  };
  log: Array<{ kind: 'tenant' | 'system'; sql: string; params: unknown[] }>;
  respondWith: (...rowsList: unknown[][]) => void;
}

function createHarness(): Harness {
  const log: Harness['log'] = [];
  const queue: unknown[][] = [];

  const makeClient = (kind: 'tenant' | 'system') => ({
    query: vi.fn(async (sql: string, params: unknown[] = []) => {
      log.push({ kind, sql, params });
      const rows = queue.shift() ?? [];
      return { rows, rowCount: rows.length };
    }),
  });

  const runner = {
    run: vi.fn(async (_ctx: unknown, fn: (q: unknown) => unknown) =>
      fn(makeClient('tenant')),
    ),
    runAsSystem: vi.fn(async (fn: (q: unknown) => unknown) =>
      fn(makeClient('system')),
    ),
  };

  return {
    runner,
    log,
    respondWith: (...rowsList) => {
      for (const rows of rowsList) queue.push(rows);
    },
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('OrganizationsRepository', () => {
  let harness: Harness;
  let repo: OrganizationsRepository;

  beforeEach(() => {
    harness = createHarness();
    repo = new OrganizationsRepository(harness.runner as never);
  });

  // ──────────────────────────────────────────────────────────────────────
  // findById
  // ──────────────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('retourne la row quand elle existe', async () => {
      const row = makeOrgRow();
      harness.respondWith([row]);

      const result = await repo.findById(makeCtx(), 'org-uuid');

      expect(result).toEqual(row);
      expect(harness.log).toHaveLength(1);
      expect(harness.log[0].kind).toBe('tenant');
      expect(harness.log[0].sql).toContain('FROM organizations');
      expect(harness.log[0].sql).toContain('WHERE id = $1');
      expect(harness.log[0].params).toEqual(['org-uuid']);
    });

    it('retourne null quand absente', async () => {
      harness.respondWith([]);
      const result = await repo.findById(makeCtx(), 'ghost');
      expect(result).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findByIdSystem
  // ──────────────────────────────────────────────────────────────────────

  describe('findByIdSystem', () => {
    it('utilise runAsSystem (bypass RLS)', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.findByIdSystem(makeCtx(), 'org-uuid');

      expect(harness.runner.runAsSystem).toHaveBeenCalledTimes(1);
      expect(harness.runner.run).not.toHaveBeenCalled();
      expect(harness.log[0].kind).toBe('system');
    });

    it('retourne la row', async () => {
      const row = makeOrgRow();
      harness.respondWith([row]);
      const result = await repo.findByIdSystem(makeCtx(), 'org-uuid');
      expect(result).toEqual(row);
    });

    it('retourne null quand absente', async () => {
      harness.respondWith([]);
      const result = await repo.findByIdSystem(makeCtx(), 'ghost');
      expect(result).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findBySlug
  // ──────────────────────────────────────────────────────────────────────

  describe('findBySlug', () => {
    it('filtre sur closed_at IS NULL', async () => {
      harness.respondWith([makeOrgRow({ slug: 'acme-cm' })]);

      await repo.findBySlug(makeCtx(), 'acme-cm');

      expect(harness.log[0].sql).toContain('WHERE slug = $1');
      expect(harness.log[0].sql).toContain('closed_at IS NULL');
      expect(harness.log[0].params).toEqual(['acme-cm']);
    });

    it('retourne la row quand slug publié', async () => {
      const row = makeOrgRow({ slug: 'acme-cm', isMarketplacePublic: true });
      harness.respondWith([row]);
      const result = await repo.findBySlug(makeCtx(), 'acme-cm');
      expect(result).toEqual(row);
    });

    it('retourne null quand slug inconnu', async () => {
      harness.respondWith([]);
      const result = await repo.findBySlug(makeCtx(), 'ghost');
      expect(result).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // list
  // ──────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('aucun filtre → WHERE closed_at IS NULL uniquement', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.list(makeCtx(), { limit: 50, includeClosed: false });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('WHERE closed_at IS NULL');
      expect(sql).toContain('ORDER BY created_at DESC, id DESC');
      // limit + 1 pour détecter la page suivante
      expect(params).toEqual([51]);
    });

    it('includeClosed → aucun filtre closed_at', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), { limit: 10, includeClosed: true });

      expect(harness.log[0].sql).not.toContain('closed_at IS NULL');
    });

    it('kind → clause castée organization_kind', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        kind: 'legal_entity',
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('kind = $1::organization_kind');
      expect(params).toEqual(['legal_entity', 11]);
    });

    it('verificationStatus → clause castée verification_status', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        verificationStatus: 'verified',
      });

      expect(harness.log[0].sql).toContain(
        'verification_status = $1::verification_status',
      );
    });

    it('countryCode → clause = $n', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        countryCode: 'CM',
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('country_code = $1');
      expect(params).toEqual(['CM', 11]);
    });

    it('q → ILIKE sur 3 colonnes avec ESCAPE', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        q: 'acme',
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('legal_name ILIKE');
      expect(sql).toContain('trade_name ILIKE');
      expect(sql).toContain('sector ILIKE');
      expect(sql).toContain("ESCAPE '\\'");
      expect(params[0]).toBe('%acme%');
    });

    it('q avec % _ échappés', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        q: '50%_off',
      });

      expect(harness.log[0].params[0]).toBe('%50\\%\\_off%');
    });

    it('hasMore=false → nextCursor null', async () => {
      const row = makeOrgRow();
      harness.respondWith([row]); // 1 row < limit(50)

      const result = await repo.list(makeCtx(), {
        limit: 50,
        includeClosed: false,
      });

      expect(result.rows).toHaveLength(1);
      expect(result.nextCursor).toBeNull();
    });

    it('hasMore=true → nextCursor encodé', async () => {
      // 3 rows pour limit=2 → hasMore
      const rows = [
        makeOrgRow({
          id: 'org-1',
          createdAt: new Date('2026-03-01T00:00:00Z'),
        }),
        makeOrgRow({
          id: 'org-2',
          createdAt: new Date('2026-02-01T00:00:00Z'),
        }),
        makeOrgRow({
          id: 'org-3',
          createdAt: new Date('2026-01-01T00:00:00Z'),
        }),
      ];
      harness.respondWith(rows);

      const result = await repo.list(makeCtx(), {
        limit: 2,
        includeClosed: false,
      });

      expect(result.rows).toHaveLength(2);
      expect(result.nextCursor).not.toBeNull();
      // Le curseur encode le dernier de la page (org-2)
      expect(typeof result.nextCursor).toBe('string');
    });

    it('cursor présent → clause keyset', async () => {
      harness.respondWith([]);

      await repo.list(makeCtx(), {
        limit: 10,
        includeClosed: false,
        cursor:
          'eyJjcmVhdGVkQXQiOiIyMDI2LTAxLTAxVDAwOjAwOjAwLjAwMFoiLCJpZCI6Im9yZy0xIn0',
      });

      const { sql } = harness.log[0];
      expect(sql).toContain('(created_at, id) <');
    });

    it('vide → rows=[] nextCursor=null', async () => {
      harness.respondWith([]);
      const result = await repo.list(makeCtx(), {
        limit: 50,
        includeClosed: false,
      });
      expect(result.rows).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // listStaffForUser
  // ──────────────────────────────────────────────────────────────────────

  describe('listStaffForUser', () => {
    it('jointure memberships + filtre status active', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.listStaffForUser(makeCtx(), 'user-uuid');

      const { sql, params } = harness.log[0];
      expect(sql).toContain('JOIN organization_memberships m');
      expect(sql).toContain("m.status = 'active'");
      expect(sql).toContain('m.user_id = $1');
      expect(params).toEqual(['user-uuid']);
    });

    it('vide → []', async () => {
      harness.respondWith([]);
      const result = await repo.listStaffForUser(makeCtx(), 'ghost');
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // create
  // ──────────────────────────────────────────────────────────────────────

  describe('create', () => {
    it("passe les params dans l'ordre et applique les défauts", async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.create(makeCtx(), {
        kind: 'legal_entity',
        legalName: 'Acme SARL',
        countryCode: 'CM',
        baseCurrency: 'XAF',
        createdBy: 'admin-uuid',
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('INSERT INTO organizations');
      expect(sql).toContain('$1::organization_kind');
      // order : kind, legalName, tradeName, sector, countryCode, region,
      //         city, address, baseCurrency, createdBy, fiscalYearStartMonth
      expect(params).toEqual([
        'legal_entity',
        'Acme SARL',
        null,
        null,
        'CM',
        null,
        null,
        null,
        'XAF',
        'admin-uuid',
        1, // défaut fiscalYearStartMonth
      ]);
    });

    it('respecte fiscalYearStartMonth fourni', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.create(makeCtx(), {
        kind: 'individual',
        legalName: 'Amina Fotso',
        countryCode: 'CM',
        baseCurrency: 'XAF',
        createdBy: 'admin-uuid',
        fiscalYearStartMonth: 4,
      });

      expect(harness.log[0].params[10]).toBe(4);
    });

    it('throws si RETURNING vide', async () => {
      harness.respondWith([]);
      await expect(
        repo.create(makeCtx(), {
          kind: 'legal_entity',
          legalName: 'Acme SARL',
          countryCode: 'CM',
          baseCurrency: 'XAF',
          createdBy: 'admin-uuid',
        }),
      ).rejects.toThrow(/INSERT sans RETURNING/);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // update
  // ──────────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('patch partiel : SET seulement les champs fournis', async () => {
      harness.respondWith([makeOrgRow({ legalName: 'Acme SA' })]);

      await repo.update(makeCtx(), 'org-uuid', { legalName: 'Acme SA' });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('UPDATE organizations');
      expect(sql).toContain('legal_name = $1');
      expect(sql).not.toContain('trade_name');
      expect(sql).not.toContain('kind');
      expect(params).toEqual(['Acme SA', 'org-uuid']);
    });

    it('plusieurs champs → clauses ordonnées selon PROFILE_COLUMNS', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.update(makeCtx(), 'org-uuid', {
        legalName: 'X',
        city: 'Yaoundé',
        fiscalYearStartMonth: 6,
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('legal_name = $1');
      expect(sql).toContain('city = $2');
      expect(sql).toContain('fiscal_year_start_month = $3');
      expect(params).toEqual(['X', 'Yaoundé', 6, 'org-uuid']);
    });

    it("patch vide → appelle findById (pas d'UPDATE)", async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.update(makeCtx(), 'org-uuid', {});

      // 1 seule requête : le findById
      expect(harness.log).toHaveLength(1);
      expect(harness.log[0].sql).toContain('FROM organizations');
      expect(harness.log[0].sql).not.toContain('UPDATE');
    });

    it('org fermée → null (WHERE closed_at IS NULL)', async () => {
      harness.respondWith([]);

      const result = await repo.update(makeCtx(), 'org-uuid', {
        legalName: 'X',
      });

      expect(result).toBeNull();
      expect(harness.log[0].sql).toContain('closed_at IS NULL');
    });

    it('whitelist stricte : les clés inconnues sont ignorées', async () => {
      harness.respondWith([makeOrgRow()]);

      // On force une clé non listée — doit être ignorée silencieusement
      await repo.update(makeCtx(), 'org-uuid', {
        legalName: 'X',
        kind: 'individual', // ← PAS dans PROFILE_COLUMNS
      } as never);

      const { sql } = harness.log[0];
      expect(sql).not.toContain('kind =');
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // updateBranding
  // ──────────────────────────────────────────────────────────────────────

  describe('updateBranding', () => {
    it('patch branding : slug + logoUrl', async () => {
      harness.respondWith([
        makeOrgRow({ slug: 'acme', logoUrl: 'https://x/y.png' }),
      ]);

      await repo.updateBranding(makeCtx(), 'org-uuid', {
        slug: 'acme',
        logoUrl: 'https://x/y.png',
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('slug = $1');
      expect(sql).toContain('logo_url = $2');
      expect(params).toEqual(['acme', 'https://x/y.png', 'org-uuid']);
    });

    it('thème JSONB accepté', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.updateBranding(makeCtx(), 'org-uuid', {
        theme: { primaryColor: '#2563eb' },
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('theme = $1');
      expect(params[0]).toEqual({ primaryColor: '#2563eb' });
    });

    it('slug null accepté (dépublication)', async () => {
      harness.respondWith([makeOrgRow({ slug: null })]);

      await repo.updateBranding(makeCtx(), 'org-uuid', { slug: null });

      const { params } = harness.log[0];
      expect(params[0]).toBeNull();
    });

    it('patch vide → findById', async () => {
      harness.respondWith([makeOrgRow()]);
      await repo.updateBranding(makeCtx(), 'org-uuid', {});
      expect(harness.log).toHaveLength(1);
      expect(harness.log[0].sql).not.toContain('UPDATE');
    });

    it('org fermée → null', async () => {
      harness.respondWith([]);
      const result = await repo.updateBranding(makeCtx(), 'org-uuid', {
        slug: 'x',
      });
      expect(result).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // setMarketplacePublished
  // ──────────────────────────────────────────────────────────────────────

  describe('setMarketplacePublished', () => {
    it('publish seul → SET is_marketplace_public + updated_at', async () => {
      harness.respondWith([makeOrgRow()]);

      await repo.setMarketplacePublished(makeCtx(), 'org-uuid', {
        publish: true,
        isFeatured: false,
        sortOrder: 0,
      });

      const { sql, params } = harness.log[0];
      expect(sql).toContain('is_marketplace_public = $1');
      // isFeatured + sortOrder présents (défauts Zod appliqués)
      expect(sql).toContain('is_featured = $2');
      expect(sql).toContain('sort_order = $3');
      expect(params).toEqual([true, false, 0, 'org-uuid']);
    });

    it("défauts non appliqués si l'appelant les omet", async () => {
      harness.respondWith([makeOrgRow()]);

      // Appel direct avec dto partiel — simule une valeur non fournie
      await repo.setMarketplacePublished(makeCtx(), 'org-uuid', {
        publish: false,
      } as never);

      const { sql, params } = harness.log[0];
      expect(sql).toContain('is_marketplace_public = $1');
      expect(sql).not.toContain('is_featured');
      expect(sql).not.toContain('sort_order');
      expect(params).toEqual([false, 'org-uuid']);
    });

    it('org fermée → null', async () => {
      harness.respondWith([]);
      const result = await repo.setMarketplacePublished(makeCtx(), 'org-uuid', {
        publish: true,
        isFeatured: false,
        sortOrder: 0,
      });
      expect(result).toBeNull();
      expect(harness.log[0].sql).toContain('closed_at IS NULL');
    });
  });
});
