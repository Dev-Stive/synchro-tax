/**
 * Rôle : Tests unitaires du `PlatformOrganizationsController`.
 *
 * ⚠️ **Périmètre strict** : on teste UNIQUEMENT le contrôleur (pass-through
 *    vers `OrganizationsService.list`). Les guards (`PlatformRoleGuard`,
 *    `SessionGuard`) sont couverts par leurs propres specs. L'absence de
 *    `@RequirePermission` effectif (PermissionsGuard skip sur route
 *    plateforme) est **documentée** dans le contrôleur — pas testée ici
 *    (c'est la responsabilité de `PlatformRoleGuard`).
 *
 * Couverture :
 *   - `list` appelle `svc.list(ctx, query)` avec les bons args
 *   - `list` retourne le résultat du service tel quel
 *   - propagation des exceptions (Forbidden, etc.)
 *   - harness minimal (findById/update non mockées — pas consommées)
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/platform-organizations.controller.ts`
 *   - `apps/api/src/features/organizations/organizations.service.ts` (type)
 *   - `vitest`
 *
 * Ressources DB touchées : AUCUNE (mock).
 *
 * Migrations d'origine : `0003_organizations_access`, `0024_organization_marketplace`
 */

import { ForbiddenException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ListOrganizationsResponseDto,
  OrganizationResponse,
} from './organizations.dto';
import { PlatformOrganizationsController } from '../platform-organizations.controller';

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contexte **plateforme** — `organizationId = null`, `membershipId = null`
 * (route hors org-scope). Le `PlatformRoleGuard` a déjà validé l'accès
 * avant d'atteindre le handler — on simule un `userId` valide + les
 * permissions plateforme habituelles.
 */
function makeCtx(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    userId: 'admin-platform-uuid',
    organizationIds: [],
    organizationId: null,
    permissions: new Set(['platform.manage_users', 'organization.read']),
    user: null,
    sessionId: 'session-uuid',
    membershipId: null,
    correlationId: 'corr-uuid',
    rateLimitPolicy: null,
    ...overrides,
  };
}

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

interface Harness {
  svc: { list: ReturnType<typeof vi.fn> };
}

function createHarness(): Harness {
  return { svc: { list: vi.fn() } };
}

// ══════════════════════════════════════════════════════════════════════════════
// TESTS
// ══════════════════════════════════════════════════════════════════════════════

describe('PlatformOrganizationsController', () => {
  let harness: Harness;
  let controller: PlatformOrganizationsController;

  beforeEach(() => {
    harness = createHarness();
    controller = new PlatformOrganizationsController(harness.svc as never);
  });

  describe('list', () => {
    it('appelle svc.list(ctx, query)', async () => {
      const expected: ListOrganizationsResponseDto = {
        items: [makeOrgResponse()],
        nextCursor: null,
      };
      harness.svc.list.mockResolvedValue(expected);
      const ctx = makeCtx();
      const query = { limit: 50, includeClosed: false } as const;

      await controller.list(ctx, query);

      expect(harness.svc.list).toHaveBeenCalledTimes(1);
      expect(harness.svc.list).toHaveBeenCalledWith(ctx, query);
    });

    it('retourne le résultat du service tel quel', async () => {
      const expected: ListOrganizationsResponseDto = {
        items: [
          makeOrgResponse({ id: 'org-1' }),
          makeOrgResponse({ id: 'org-2' }),
        ],
        nextCursor: 'cursor-abc',
      };
      harness.svc.list.mockResolvedValue(expected);

      const result = await controller.list(makeCtx(), {
        limit: 50,
        includeClosed: false,
      });

      expect(result).toEqual(expected);
      expect(result.items).toHaveLength(2);
      expect(result.nextCursor).toBe('cursor-abc');
    });

    it('propage ForbiddenException (aucun rôle plateforme)', async () => {
      harness.svc.list.mockRejectedValue(
        new ForbiddenException('Rôle plateforme requis'),
      );

      await expect(
        controller.list(makeCtx(), { limit: 50, includeClosed: false }),
      ).rejects.toThrow(ForbiddenException);
    });

    it("le harness n'expose PAS findById (non appelé par ce contrôleur)", () => {
      expect((harness.svc as Record<string, unknown>).findById).toBeUndefined();
    });

    it("le harness n'expose PAS softClose (non appelé par ce contrôleur)", () => {
      expect(
        (harness.svc as Record<string, unknown>).softClose,
      ).toBeUndefined();
    });
  });
});
