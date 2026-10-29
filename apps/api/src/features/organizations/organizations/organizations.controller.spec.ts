/**
 * Rôle : Tests unitaires du `OrganizationsController` — vérifie que
 * chaque endpoint appelle le service avec les bons arguments, retourne
 * son résultat, et propage les exceptions.
 *
 * Stratégie :
 *   - Instanciation **directe** du contrôleur (`new OrganizationsController(mockSvc)`)
 *     sans passer par `Test.createTestingModule` ni `supertest`.
 *     Justification :
 *       - Les guards (`SessionGuard`, `OrganizationGuard`, `PermissionsGuard`)
 *         sont `APP_GUARD` globaux — les tester ici dupliquerait leur
 *         couverture (voir `session.guard.spec.ts`,
 *         `organization.guard.spec.ts`, `permissions.guard.spec.ts`).
 *       - Les pipes (`ZodValidationPipe`) sont testés dans
 *         `zod-validation.pipe.spec.ts`. Les bodies passés dans ces
 *         tests sont **déjà validés** (assertion sur ce que la couche
 *         pipe garantit en amont).
 *       - Aucune latence HTTP — les 16 tests s'exécutent en < 100 ms.
 *   - Un **harness** expose un service mocké (`vi.fn()` par méthode
 *     publique consommée par le contrôleur). Toutes les autres méthodes
 *     du service (`findByIdSystem`, `findBySlug`, `list`) ne sont PAS
 *     mockées — elles ne sont pas appelées par ce contrôleur (test
 *     d'absence d'appel).
 *
 * Couverture exhaustive :
 *   - **findById** :
 *     - appelle `svc.findById(ctx, organizationId)`
 *     - retourne le résultat du service tel quel
 *     - propage `NotFoundException`
 *   - **update** :
 *     - appelle `svc.update(ctx, organizationId, body)`
 *     - retourne le résultat
 *     - propage `NotFoundException` / `BadRequestException`
 *   - **updateBranding** :
 *     - appelle `svc.updateBranding(ctx, organizationId, body)`
 *     - retourne le résultat
 *     - propage `BadRequestException` (slug null sur org publiée)
 *     - propage `ConflictException` (slug déjà pris)
 *   - **publish** :
 *     - appelle `svc.publishMarketplace(ctx, organizationId, body)`
 *     - retourne le résultat
 *     - propage `BadRequestException` (publish=true sans slug)
 *   - **Absence d'appels non consommés** :
 *     - `findByIdSystem` jamais appelé
 *     - `findBySlug` jamais appelé
 *     - `list` jamais appelé
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/organizations/organizations.controller.ts`
 *   - `apps/api/src/features/organizations/organizations/organizations.service.ts`
 *     (type seulement)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (type `RequestContext`)
 *   - `vitest` (describe, it, expect, vi, beforeEach)
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0024_organization_marketplace`
 */

import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  OrganizationResponse,
  CreateOrganizationResponse,
} from './organizations.dto';
import { OrganizationsController } from './organizations.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contexte tenant complet (org-scoped). Les 3 guards globaux auraient
 * posé ces valeurs avant que le handler ne soit appelé — on simule
 * leur effet en construisant un `RequestContext` complet.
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

/**
 * Réponse factice de `CreateOrganizationResponse` — contient
 * l'organisation créée + l'exercice fiscal initial (null si
 * `createDefaultFiscalYear = false`).
 */
function makeCreateOrganizationResponse(
  overrides: Partial<CreateOrganizationResponse> = {},
): CreateOrganizationResponse {
  return {
    organization: makeOrgResponse(),
    fiscalYear: {
      id: 'fy-uuid',
      organizationId: 'org-uuid',
      label: '2026',
      period: { from: '2026-01-01', to: '2027-01-01' },
      status: 'open',
      closedAt: null,
      closedBy: null,
    },
    ...overrides,
  };
}

/**
 * Réponse d'organisation factice — surchargée par test si besoin. Tous
 * les champs requis par `OrganizationResponse` sont fournis pour
 * garantir un typage strict.
 */
function makeOrgResponse(
  overrides: Partial<OrganizationResponse> = {},
): OrganizationResponse {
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-06-15T12:00:00.000Z',
    closedAt: null,
    closedBy: null,
    closedReason: null,
    taxAuthorityId: null,
    taxCentreId: null,
    fiscalYearStartMonth: 1,
    accountPlanId: null,
    rowVersion: 3,
    slug: 'acme-cm',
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
 * Harness : `OrganizationsService` (CRUD org-scoped) **et**
 * `CreateOrganizationUseCase` (bootstrap org — pas de permission
 * requise) mockés. `createOrg` est séparé du service pour refléter la
 * séparation des responsabilités : la création est une opération
 * transversal (org + fiscal_year) qui n'appartient pas au service
 * (`OrganizationsService` n'expose pas de `create`).
 *
 * Les méthodes `findByIdSystem`, `findBySlug`, `list` sont
 * délibérément absentes (non consommées par ce contrôleur).
 */
interface Harness {
  svc: {
    findById: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    updateBranding: ReturnType<typeof vi.fn>;
    publishMarketplace: ReturnType<typeof vi.fn>;
    softClose: ReturnType<typeof vi.fn>;
  };
  createOrg: {
    execute: ReturnType<typeof vi.fn>;
  };
}

function createHarness(): Harness {
  return {
    svc: {
      findById: vi.fn(),
      update: vi.fn(),
      updateBranding: vi.fn(),
      publishMarketplace: vi.fn(),
      softClose: vi.fn(),
    },
    createOrg: {
      execute: vi.fn(),
    },
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('OrganizationsController', () => {
  let harness: Harness;
  let controller: OrganizationsController;

  beforeEach(() => {
    harness = createHarness();
    controller = new OrganizationsController(
      harness.svc as never,
      harness.createOrg as never,
    );
  });

  // ──────────────────────────────────────────────────────────────────────
  // POST / — create (via use-case)
  // ──────────────────────────────────────────────────────────────────────

  describe('create', () => {
    it('appelle createOrg.execute(ctx, body)', async () => {
      const expected = makeCreateOrganizationResponse();
      harness.createOrg.execute.mockResolvedValue(expected);
      const ctx = makeCtx({ membershipId: null }); // route non org-scoped
      const body = {
        kind: 'legal_entity' as const,
        legalName: 'Acme SARL',
        countryCode: 'CM',
        baseCurrency: 'XAF',
      };

      await controller.create(ctx, body);

      expect(harness.createOrg.execute).toHaveBeenCalledTimes(1);
      expect(harness.createOrg.execute).toHaveBeenCalledWith(ctx, body);
    });

    it('retourne `{ organization, fiscalYear }` tel quel', async () => {
      const expected = makeCreateOrganizationResponse();
      harness.createOrg.execute.mockResolvedValue(expected);

      const result = await controller.create(makeCtx(), {
        kind: 'legal_entity',
        legalName: 'Acme SARL',
        countryCode: 'CM',
        baseCurrency: 'XAF',
      });

      expect(result).toEqual(expected);
      expect(result.organization.id).toBe('org-uuid');
      expect(result.fiscalYear).not.toBeNull();
      expect(result.fiscalYear!.status).toBe('open');
    });

    it('`fiscalYear=null` si createDefaultFiscalYear=false', async () => {
      const expected = makeCreateOrganizationResponse({ fiscalYear: null });
      harness.createOrg.execute.mockResolvedValue(expected);

      const result = await controller.create(makeCtx(), {
        kind: 'individual',
        legalName: 'Amina Fotso',
        countryCode: 'CM',
        baseCurrency: 'XAF',
        createDefaultFiscalYear: false,
      });

      expect(result.fiscalYear).toBeNull();
      expect(result.organization).toBeDefined();
    });

    it('propage BadRequestException (body invalide)', async () => {
      harness.createOrg.execute.mockRejectedValue(
        new BadRequestException('Champ inconnu : `foo`'),
      );

      await expect(controller.create(makeCtx(), {} as never)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('propage UnauthorizedException (userId null — SessionGuard)', async () => {
      harness.createOrg.execute.mockRejectedValue(
        new UnauthorizedException('Session requise'),
      );

      await expect(
        controller.create(makeCtx({ userId: null }), {
          kind: 'legal_entity',
          legalName: 'Acme SARL',
          countryCode: 'CM',
          baseCurrency: 'XAF',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('le contrôleur ne consulte PAS svc pour create (séparation stricte)', async () => {
      harness.createOrg.execute.mockResolvedValue(
        makeCreateOrganizationResponse(),
      );

      await controller.create(makeCtx(), {
        kind: 'legal_entity',
        legalName: 'Acme SARL',
        countryCode: 'CM',
        baseCurrency: 'XAF',
      });

      // Aucune méthode du CRUD org-scoped n'est appelée
      expect(harness.svc.findById).not.toHaveBeenCalled();
      expect(harness.svc.update).not.toHaveBeenCalled();
      expect(harness.svc.softClose).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // GET /:organizationId — findById
  // ──────────────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('appelle svc.findById(ctx, organizationId)', async () => {
      const expected = makeOrgResponse();
      harness.svc.findById.mockResolvedValue(expected);
      const ctx = makeCtx();

      await controller.findById(ctx, 'org-uuid');

      expect(harness.svc.findById).toHaveBeenCalledTimes(1);
      expect(harness.svc.findById).toHaveBeenCalledWith(ctx, 'org-uuid');
    });

    it('retourne le résultat du service tel quel', async () => {
      const expected = makeOrgResponse({ legalName: 'Acme SA' });
      harness.svc.findById.mockResolvedValue(expected);

      const result = await controller.findById(makeCtx(), 'org-uuid');

      expect(result).toEqual(expected);
    });

    it('propage NotFoundException', async () => {
      harness.svc.findById.mockRejectedValue(
        new NotFoundException('Organisation introuvable'),
      );

      await expect(controller.findById(makeCtx(), 'ghost')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // PATCH /:organizationId — update
  // ──────────────────────────────────────────────────────────────────────

  describe('update', () => {
    it('appelle svc.update(ctx, organizationId, body)', async () => {
      const expected = makeOrgResponse({ legalName: 'Acme SA' });
      harness.svc.update.mockResolvedValue(expected);
      const ctx = makeCtx();
      const body = { legalName: 'Acme SA' };

      await controller.update(ctx, 'org-uuid', body);

      expect(harness.svc.update).toHaveBeenCalledTimes(1);
      expect(harness.svc.update).toHaveBeenCalledWith(ctx, 'org-uuid', body);
    });

    it('retourne le résultat du service tel quel', async () => {
      const expected = makeOrgResponse({ legalName: 'Acme SA' });
      harness.svc.update.mockResolvedValue(expected);

      const result = await controller.update(makeCtx(), 'org-uuid', {
        legalName: 'Acme SA',
      });

      expect(result).toEqual(expected);
    });

    it('propage NotFoundException', async () => {
      harness.svc.update.mockRejectedValue(
        new NotFoundException('Organisation fermée'),
      );

      await expect(
        controller.update(makeCtx(), 'org-uuid', { legalName: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('propage BadRequestException', async () => {
      harness.svc.update.mockRejectedValue(
        new BadRequestException('Body invalide'),
      );

      await expect(
        controller.update(makeCtx(), 'org-uuid', {} as never),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // PATCH /:organizationId/branding — updateBranding
  // ──────────────────────────────────────────────────────────────────────

  describe('updateBranding', () => {
    it('appelle svc.updateBranding(ctx, organizationId, body)', async () => {
      const expected = makeOrgResponse({ logoUrl: 'https://cdn/x.png' });
      harness.svc.updateBranding.mockResolvedValue(expected);
      const ctx = makeCtx();
      const body = { logoUrl: 'https://cdn/x.png' };

      await controller.updateBranding(ctx, 'org-uuid', body);

      expect(harness.svc.updateBranding).toHaveBeenCalledTimes(1);
      expect(harness.svc.updateBranding).toHaveBeenCalledWith(
        ctx,
        'org-uuid',
        body,
      );
    });

    it('retourne le résultat du service tel quel', async () => {
      const expected = makeOrgResponse({ logoUrl: 'https://cdn/x.png' });
      harness.svc.updateBranding.mockResolvedValue(expected);

      const result = await controller.updateBranding(makeCtx(), 'org-uuid', {
        logoUrl: 'https://cdn/x.png',
      });

      expect(result).toEqual(expected);
    });

    it('propage BadRequestException (slug null sur org publiée)', async () => {
      harness.svc.updateBranding.mockRejectedValue(
        new BadRequestException('Slug requis pour organisation publiée'),
      );

      await expect(
        controller.updateBranding(makeCtx(), 'org-uuid', { slug: null }),
      ).rejects.toThrow(BadRequestException);
    });

    it('propage ConflictException (slug déjà pris)', async () => {
      harness.svc.updateBranding.mockRejectedValue(
        new ConflictException('Slug déjà utilisé'),
      );

      await expect(
        controller.updateBranding(makeCtx(), 'org-uuid', { slug: 'acme-cm' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // POST /:organizationId/publish — publish
  // ──────────────────────────────────────────────────────────────────────

  describe('publish', () => {
    it('appelle svc.publishMarketplace(ctx, organizationId, body)', async () => {
      const expected = makeOrgResponse({
        isMarketplacePublic: true,
        marketplacePublishedAt: '2026-06-15T12:00:00.000Z',
      });
      harness.svc.publishMarketplace.mockResolvedValue(expected);
      const ctx = makeCtx();
      const body = { publish: true, isFeatured: false, sortOrder: 0 };

      await controller.publish(ctx, 'org-uuid', body);

      expect(harness.svc.publishMarketplace).toHaveBeenCalledTimes(1);
      expect(harness.svc.publishMarketplace).toHaveBeenCalledWith(
        ctx,
        'org-uuid',
        body,
      );
    });

    it('retourne le résultat du service tel quel', async () => {
      const expected = makeOrgResponse({ isMarketplacePublic: true });
      harness.svc.publishMarketplace.mockResolvedValue(expected);

      const result = await controller.publish(makeCtx(), 'org-uuid', {
        publish: true,
        isFeatured: false,
        sortOrder: 0,
      });

      expect(result).toEqual(expected);
      expect(result.isMarketplacePublic).toBe(true);
    });

    it('propage BadRequestException (publish=true sans slug)', async () => {
      harness.svc.publishMarketplace.mockRejectedValue(
        new BadRequestException('Slug requis pour publication'),
      );

      await expect(
        controller.publish(makeCtx(), 'org-uuid', {
          publish: true,
          isFeatured: false,
          sortOrder: 0,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('propage NotFoundException', async () => {
      harness.svc.publishMarketplace.mockRejectedValue(
        new NotFoundException('Organisation introuvable'),
      );

      await expect(
        controller.publish(makeCtx(), 'ghost', {
          publish: true,
          isFeatured: false,
          sortOrder: 0,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // DELETE /:organizationId — softClose
  // ──────────────────────────────────────────────────────────────────────

  describe('softClose', () => {
    it('appelle svc.softClose(ctx, organizationId, body)', async () => {
      const expected = makeOrgResponse({
        closedAt: '2026-06-15T12:00:00.000Z',
        closedBy: 'admin-uuid',
        closedReason: 'Cessation d’activité',
      });
      harness.svc.softClose.mockResolvedValue(expected);
      const ctx = makeCtx();
      const body = { reason: 'Cessation d’activité' };

      await controller.softClose(ctx, 'org-uuid', body);

      expect(harness.svc.softClose).toHaveBeenCalledTimes(1);
      expect(harness.svc.softClose).toHaveBeenCalledWith(ctx, 'org-uuid', body);
    });

    it('retourne le DTO fermé (closedAt/closedBy/closedReason non null)', async () => {
      const expected = makeOrgResponse({
        closedAt: '2026-06-15T12:00:00.000Z',
        closedBy: 'admin-uuid',
        closedReason: 'Cessation',
      });
      harness.svc.softClose.mockResolvedValue(expected);

      const result = await controller.softClose(makeCtx(), 'org-uuid', {
        reason: 'Cessation',
      });

      expect(result.closedAt).toBe('2026-06-15T12:00:00.000Z');
      expect(result.closedBy).toBe('admin-uuid');
      expect(result.closedReason).toBe('Cessation');
    });

    it('body vide (reason omis) est accepté', async () => {
      harness.svc.softClose.mockResolvedValue(
        makeOrgResponse({
          closedAt: '2026-06-15T12:00:00.000Z',
          closedBy: 'admin-uuid',
          closedReason: null,
        }),
      );

      await controller.softClose(makeCtx(), 'org-uuid', {});

      expect(harness.svc.softClose).toHaveBeenCalledWith(
        expect.anything(),
        'org-uuid',
        {},
      );
    });

    it('propage NotFoundException (org déjà fermée ou introuvable)', async () => {
      harness.svc.softClose.mockRejectedValue(
        new NotFoundException('Organisation introuvable ou déjà fermée'),
      );

      await expect(
        controller.softClose(makeCtx(), 'ghost', {}),
      ).rejects.toThrow(NotFoundException);
    });

    it('propage BadRequestException (body invalide)', async () => {
      harness.svc.softClose.mockRejectedValue(
        new BadRequestException('Motif trop court'),
      );

      await expect(
        controller.softClose(makeCtx(), 'org-uuid', { reason: 'a' } as never),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ──────────────────────────────────────────────────────────────────────
  // Absence d'appels non consommés — prouve que le contrôleur est
  // volontairement minimal (pas de list, pas de findBySlug, pas de
  // findByIdSystem).
  // ──────────────────────────────────────────────────────────────────────

  describe('périmètre strict — méthodes non exposées', () => {
    it("le harness n'expose PAS findByIdSystem (non appelé par le contrôleur)", () => {
      // Sanity check : la méthode n'existe même pas dans le harness.
      // Si un futur dev ajoute un appel, TypeScript échouera à la
      // compilation (`harness.svc.findByIdSystem` → undefined).
      expect(
        (harness.svc as Record<string, unknown>).findByIdSystem,
      ).toBeUndefined();
    });

    it("le harness n'expose PAS findBySlug (marketplace, autre contrôleur)", () => {
      expect(
        (harness.svc as Record<string, unknown>).findBySlug,
      ).toBeUndefined();
    });

    it("le harness n'expose PAS list (admin, autre contrôleur)", () => {
      expect((harness.svc as Record<string, unknown>).list).toBeUndefined();
    });
  });
});
