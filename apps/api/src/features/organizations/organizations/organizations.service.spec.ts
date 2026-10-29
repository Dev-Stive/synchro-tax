/**
 * Rôle : Tests unitaires de `OrganizationsService`. Le
 * `OrganizationsRepository` est mocké via `vi.fn()` — aucune connexion
 * DB, aucun réseau.
 *
 * Stratégie :
 *   - Un **harness** expose un repo mocké avec toutes les méthodes
 *     publiques consommées par le service. Chaque test configure
 *     `mockResolvedValue` / `mockRejectedValue` selon son scénario.
 *   - Chaque test vérifie (a) les arguments passés au repo, (b) le
 *     retour mappé, (c) les exceptions typées (`NotFoundException`,
 *     `BadRequestException`, `InternalServerErrorException`).
 *
 * ⚠️ **Périmètre strict** : seules les méthodes PUBLIQUES du service
 *    sont testées — les méthodes `private` (`requireOrgId`, `notFound`,
 *    `toResponse`) sont couvertes indirectement via les méthodes
 *    publiques. Le service n'expose PAS `create` (orchestration via
 *    `CreateOrganizationUseCase`).
 *
 * Couverture exhaustive :
 *   - `findById` : requireOrgId, happy path, 404 (repo retourne null)
 *   - `findByIdSystem` : happy path, 404 (bypass RLS)
 *   - `findBySlug` : happy path, 404 (slug inconnu avec code marketplace)
 *   - `list` : happy path, vide, pagination (nextCursor)
 *   - `update` : requireOrgId, happy path, 404 (org fermée)
 *   - `updateBranding` : requireOrgId, fail-fast 400 (slug null sur org
 *     publiée), happy path, 404
 *   - `publishMarketplace` : requireOrgId, fail-fast 400 (publish sans
 *     slug), publish sans vérif (publish=false), happy path, 404
 *   - `toResponse` : vérifie la conversion Date → ISO + null preservation
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/organizations/organizations.service.ts`
 *   - `apps/api/src/features/organizations/organizations/organizations.repository.ts`
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 */

import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { TenantContext } from '../../../database/tenant-context';
import { OrganizationsService } from './organizations.service';
import type { OrganizationsRow } from './organizations.repository';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS — contexte, row, harness
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Construit un `RequestContext` complet (org-scoped) pour les tests.
 * `organizationId` par défaut non null — les tests qui veulent tester
 * `requireOrgId` passent `{ organizationId: null }`.
 */
function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: 'admin-uuid',
    organizationIds: ['org-uuid'],
    organizationId: 'org-uuid',
    permissions: new Set(['organization.read', 'organization.update']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: 'membership-uuid',
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

/** Contexte tenant minimal (public / system). */
function makeTenantCtx(): TenantContext {
  return { userId: null, organizationIds: [] };
}

/**
 * Row `organizations` par défaut — surchargée par test. Tous les
 * champs sont fournis pour garantir un `toResponse` complet.
 */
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
    updatedAt: new Date('2026-01-15T00:00:00Z'),
    closedAt: null,
    closedBy: null,
    closedReason: null,
    taxAuthorityId: null,
    taxCentreId: null,
    fiscalYearStartMonth: 1,
    accountPlanId: null,
    rowVersion: 3,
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

/**
 * Harness : repo mocké avec toutes les méthodes consommées par le
 * service. Chaque méthode est un `vi.fn()` indépendant — les tests
 * configurent le retour attendu avant l'appel.
 */
interface Harness {
  repo: {
    findById: ReturnType<typeof vi.fn>;
    findByIdSystem: ReturnType<typeof vi.fn>;
    findBySlug: ReturnType<typeof vi.fn>;
    list: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateBranding: ReturnType<typeof vi.fn>;
    setMarketplacePublished: ReturnType<typeof vi.fn>;
  };
}

function createHarness(): Harness {
  return {
    repo: {
      findById: vi.fn(),
      findByIdSystem: vi.fn(),
      findBySlug: vi.fn(),
      list: vi.fn(),
      update: vi.fn(),
      updateBranding: vi.fn(),
      setMarketplacePublished: vi.fn(),
    },
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('OrganizationsService', () => {
  let harness: Harness;
  let service: OrganizationsService;

  beforeEach(() => {
    harness = createHarness();
    service = new OrganizationsService(harness.repo as never);
  });

  // ──────────────────────────────────────────────────────────────────────
  // findById — RLS normale
  // ──────────────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('requireOrgId : throws InternalServerErrorException si organizationId est null', async () => {
      await expect(
        service.findById(makeCtx({ organizationId: null }), 'org-uuid'),
      ).rejects.toThrow(InternalServerErrorException);
      expect(harness.repo.findById).not.toHaveBeenCalled();
    });

    it('happy path : retourne le DTO mappé', async () => {
      harness.repo.findById.mockResolvedValue(makeOrgRow());

      const result = await service.findById(makeCtx(), 'org-uuid');

      expect(harness.repo.findById).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-uuid' }),
        'org-uuid',
      );
      expect(result.id).toBe('org-uuid');
      expect(result.legalName).toBe('Acme SARL');
      expect(result.createdAt).toBe('2026-01-01T00:00:00.000Z');
    });

    it('404 si le repo retourne null', async () => {
      harness.repo.findById.mockResolvedValue(null);

      await expect(service.findById(makeCtx(), 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findByIdSystem — bypass RLS (usage interne)
  // ──────────────────────────────────────────────────────────────────────

  describe('findByIdSystem', () => {
    it('happy path : pas de requireOrgId (TenantContext accepté)', async () => {
      harness.repo.findByIdSystem.mockResolvedValue(makeOrgRow());

      const result = await service.findByIdSystem(makeTenantCtx(), 'org-uuid');

      expect(harness.repo.findByIdSystem).toHaveBeenCalledWith(
        expect.anything(),
        'org-uuid',
      );
      expect(result.id).toBe('org-uuid');
    });

    it('404 si org introuvable', async () => {
      harness.repo.findByIdSystem.mockResolvedValue(null);

      await expect(
        service.findByIdSystem(makeTenantCtx(), 'ghost'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // findBySlug — RLS normale (marketplace public)
  // ──────────────────────────────────────────────────────────────────────

  describe('findBySlug', () => {
    it('happy path : retourne le DTO', async () => {
      harness.repo.findBySlug.mockResolvedValue(
        makeOrgRow({ slug: 'acme-cm', isMarketplacePublic: true }),
      );

      const result = await service.findBySlug(makeTenantCtx(), 'acme-cm');

      expect(harness.repo.findBySlug).toHaveBeenCalledWith(
        expect.anything(),
        'acme-cm',
      );
      expect(result.slug).toBe('acme-cm');
    });

    it('404 avec code marketplace quand slug inconnu', async () => {
      harness.repo.findBySlug.mockResolvedValue(null);

      await expect(
        service.findBySlug(makeTenantCtx(), 'ghost'),
      ).rejects.toThrow(NotFoundException);

      // Vérifie le code d'erreur marketplace
      await expect(
        service.findBySlug(makeTenantCtx(), 'ghost'),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'marketplace.organization_not_found',
        }),
      });
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // list — admin plateforme (pas de requireOrgId)
  // ──────────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('happy path : items mappés + nextCursor', async () => {
      harness.repo.list.mockResolvedValue({
        rows: [makeOrgRow(), makeOrgRow({ id: 'org-2' })],
        nextCursor: 'cursor-abc',
      });

      const result = await service.list(makeCtx(), {
        limit: 50,
        includeClosed: false,
      });

      expect(harness.repo.list).toHaveBeenCalledWith(expect.anything(), {
        limit: 50,
        includeClosed: false,
      });
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe('cursor-abc');
    });

    it('vide → items=[] nextCursor=null', async () => {
      harness.repo.list.mockResolvedValue({ rows: [], nextCursor: null });

      const result = await service.list(makeCtx(), {
        limit: 50,
        includeClosed: false,
      });

      expect(result.items).toEqual([]);
      expect(result.nextCursor).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // update — profil fiscal
  // ──────────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('requireOrgId : throws si organizationId null', async () => {
      await expect(
        service.update(makeCtx({ organizationId: null }), 'org-uuid', {
          legalName: 'X',
        }),
      ).rejects.toThrow(InternalServerErrorException);
      expect(harness.repo.update).not.toHaveBeenCalled();
    });

    it('happy path : passe le dto au repo et retourne le DTO', async () => {
      harness.repo.update.mockResolvedValue(
        makeOrgRow({ legalName: 'Acme SA' }),
      );

      const result = await service.update(makeCtx(), 'org-uuid', {
        legalName: 'Acme SA',
      });

      expect(harness.repo.update).toHaveBeenCalledWith(
        expect.anything(),
        'org-uuid',
        { legalName: 'Acme SA' },
      );
      expect(result.legalName).toBe('Acme SA');
    });

    it('404 si org fermée ou introuvable', async () => {
      harness.repo.update.mockResolvedValue(null);

      await expect(
        service.update(makeCtx(), 'org-uuid', { legalName: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // updateBranding — branding visuel
  // ──────────────────────────────────────────────────────────────────────

  describe('updateBranding', () => {
    it('requireOrgId : throws si organizationId null', async () => {
      await expect(
        service.updateBranding(makeCtx({ organizationId: null }), 'org-uuid', {
          slug: 'acme',
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('fail-fast 400 : slug=null sur org publiée', async () => {
      harness.repo.findById.mockResolvedValue(
        makeOrgRow({ isMarketplacePublic: true, slug: 'acme' }),
      );

      await expect(
        service.updateBranding(makeCtx(), 'org-uuid', { slug: null }),
      ).rejects.toThrow(BadRequestException);

      // Le repo.updateBranding NE doit PAS avoir été appelé
      expect(harness.repo.updateBranding).not.toHaveBeenCalled();
    });

    it('slug=null autorisé si org NON publiée', async () => {
      harness.repo.findById.mockResolvedValue(
        makeOrgRow({ isMarketplacePublic: false }),
      );
      harness.repo.updateBranding.mockResolvedValue(makeOrgRow({ slug: null }));

      const result = await service.updateBranding(makeCtx(), 'org-uuid', {
        slug: null,
      });

      expect(harness.repo.updateBranding).toHaveBeenCalled();
      expect(result.slug).toBeNull();
    });

    it('slug=null sur org introuvable → 404', async () => {
      harness.repo.findById.mockResolvedValue(null);

      await expect(
        service.updateBranding(makeCtx(), 'org-uuid', { slug: null }),
      ).rejects.toThrow(NotFoundException);
    });

    it('happy path sans slug : pas de fail-fast', async () => {
      harness.repo.updateBranding.mockResolvedValue(
        makeOrgRow({ logoUrl: 'https://cdn/x.png' }),
      );

      const result = await service.updateBranding(makeCtx(), 'org-uuid', {
        logoUrl: 'https://cdn/x.png',
      });

      expect(harness.repo.findById).not.toHaveBeenCalled();
      expect(harness.repo.updateBranding).toHaveBeenCalled();
      expect(result.logoUrl).toBe('https://cdn/x.png');
    });

    it('404 si org fermée (repo retourne null)', async () => {
      harness.repo.updateBranding.mockResolvedValue(null);

      await expect(
        service.updateBranding(makeCtx(), 'org-uuid', {
          logoUrl: 'https://cdn/x.png',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // publishMarketplace — bascule marketplace
  // ──────────────────────────────────────────────────────────────────────

  describe('publishMarketplace', () => {
    it('requireOrgId : throws si organizationId null', async () => {
      await expect(
        service.publishMarketplace(
          makeCtx({ organizationId: null }),
          'org-uuid',
          {
            publish: true,
            isFeatured: false,
            sortOrder: 0,
          },
        ),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('fail-fast 400 : publish=true sans slug', async () => {
      harness.repo.findById.mockResolvedValue(makeOrgRow({ slug: null }));

      await expect(
        service.publishMarketplace(makeCtx(), 'org-uuid', {
          publish: true,
          isFeatured: false,
          sortOrder: 0,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(harness.repo.setMarketplacePublished).not.toHaveBeenCalled();
    });

    it('publish=true sur org introuvable → 404', async () => {
      harness.repo.findById.mockResolvedValue(null);

      await expect(
        service.publishMarketplace(makeCtx(), 'org-uuid', {
          publish: true,
          isFeatured: false,
          sortOrder: 0,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('publish=false : pas de vérification de slug (dépublication)', async () => {
      harness.repo.setMarketplacePublished.mockResolvedValue(
        makeOrgRow({ isMarketplacePublic: false }),
      );

      const result = await service.publishMarketplace(makeCtx(), 'org-uuid', {
        publish: false,
        isFeatured: false,
        sortOrder: 0,
      });

      // Pas de findById — la dépublication ne requiert pas de slug
      expect(harness.repo.findById).not.toHaveBeenCalled();
      expect(harness.repo.setMarketplacePublished).toHaveBeenCalled();
      expect(result.isMarketplacePublic).toBe(false);
    });

    it('happy path publish=true avec slug', async () => {
      harness.repo.findById.mockResolvedValue(makeOrgRow({ slug: 'acme' }));
      harness.repo.setMarketplacePublished.mockResolvedValue(
        makeOrgRow({
          slug: 'acme',
          isMarketplacePublic: true,
          marketplacePublishedAt: new Date('2026-06-01T00:00:00Z'),
        }),
      );

      const result = await service.publishMarketplace(makeCtx(), 'org-uuid', {
        publish: true,
        isFeatured: true,
        sortOrder: 10,
      });

      expect(result.isMarketplacePublic).toBe(true);
      expect(result.marketplacePublishedAt).toBe('2026-06-01T00:00:00.000Z');
    });

    it('404 si org fermée après le fail-fast', async () => {
      harness.repo.findById.mockResolvedValue(makeOrgRow({ slug: 'acme' }));
      harness.repo.setMarketplacePublished.mockResolvedValue(null);

      await expect(
        service.publishMarketplace(makeCtx(), 'org-uuid', {
          publish: true,
          isFeatured: false,
          sortOrder: 0,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
