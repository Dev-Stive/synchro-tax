/**
 * Rôle : Tests du cas d'usage `invite-member`. Nominal, refus permission, cas limites (statut incomplet, preuve manquante, conflit de version), erreurs DB traduites (23505, 23503, 55000 si verrou).
 *
 * Dépend de :
 *   - apps/api/src/features/organizations/use-cases/invite-member.use-case.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - describe('Invite-memberUseCase', () => ...)
 *   - it('exécute dans une seule transaction')
 *   - it('refuse sans permission')
 *   - it('traduit les erreurs de contrainte')
 *
 * À respecter :
 *   - Repository mocké, aucune connexion DB.
 *   - Vérifier qu'aucune mutation partielle n'est possible en cas d'erreur.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';

import type { TenantContext } from '../../../database/tenant-context';
import type { InvitationsRow } from '../invitations/invitations.repository';
import { InviteMemberUseCase } from './invite-member.use-case';

const SECRET = '0123456789abcdef0123456789abcdef';

function makeCtx(overrides: Partial<TenantContext> = {}): TenantContext {
  return { userId: 'user-uuid', organizationIds: ['org-uuid'], ...overrides };
}

function makeRow(overrides: Partial<InvitationsRow> = {}): InvitationsRow {
  return {
    id: 'inv-uuid',
    organizationId: 'org-uuid',
    invitationKind: 'staff',
    inviteeEmail: 'amina@example.cm',
    inviteePhone: null,
    roleId: 'role-uuid',
    roleCode: 'accountant',
    periodFrom: null,
    periodTo: null,
    tokenHash: 'hash',
    invitedBy: 'user-uuid',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    expiresAt: new Date('2026-01-08T00:00:00Z'),
    acceptedAt: null,
    acceptedBy: null,
    revokedAt: null,
    ...overrides,
  };
}

describe('InviteMemberUseCase', () => {
  let repo: ReturnType<typeof makeRepo>;
  let config: { get: ReturnType<typeof vi.fn> };
  let useCase: InviteMemberUseCase;

  function makeRepo() {
    return {
      findRoleInOrg: vi.fn(),
      findPendingByOrgAndContact: vi.fn(),
      create: vi.fn(),
    };
  }

  beforeEach(() => {
    repo = makeRepo();
    config = {
      get: vi.fn((key: string) =>
        key === 'fastapi.hmacSecret' ? SECRET : 'https://guc.cm',
      ),
    };
    useCase = new InviteMemberUseCase(repo as never, config as never);
  });

  const baseInput = {
    invitationKind: 'staff' as const,
    inviteeEmail: 'amina@example.cm',
    roleId: 'role-uuid',
    expiresInSeconds: 604800,
  };

  it('rejette si ctx.userId est null', async () => {
    await expect(
      useCase.execute(makeCtx({ userId: null }), 'org-uuid', baseInput),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejette si org absente de ctx.organizationIds', async () => {
    await expect(
      useCase.execute(
        makeCtx({ organizationIds: ['other-org'] }),
        'org-uuid',
        baseInput,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejette kind=staff sans roleId', async () => {
    await expect(
      useCase.execute(makeCtx(), 'org-uuid', { ...baseInput, roleId: null }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejette kind=customer avec roleId', async () => {
    await expect(
      useCase.execute(makeCtx(), 'org-uuid', {
        invitationKind: 'customer',
        inviteeEmail: 'amina@example.cm',
        roleId: 'role-uuid',
        expiresInSeconds: 604800,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejette roleId hors org (findRoleInOrg null)', async () => {
    repo.findRoleInOrg.mockResolvedValue(null);
    await expect(
      useCase.execute(makeCtx(), 'org-uuid', baseInput),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejette roleId plateforme (scopeKind=platform)', async () => {
    repo.findRoleInOrg.mockResolvedValue({
      id: 'role-uuid',
      code: 'platform_admin',
      scopeKind: 'platform',
    });
    await expect(
      useCase.execute(makeCtx(), 'org-uuid', baseInput),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejette doublon (invitation en attente existante)', async () => {
    repo.findRoleInOrg.mockResolvedValue({
      id: 'role-uuid',
      code: 'accountant',
      scopeKind: 'organization',
    });
    repo.findPendingByOrgAndContact.mockResolvedValue(makeRow());

    await expect(
      useCase.execute(makeCtx(), 'org-uuid', baseInput),
    ).rejects.toThrow(ConflictException);
  });

  it('happy path : crée, retourne token en clair, hash persisté', async () => {
    repo.findRoleInOrg.mockResolvedValue({
      id: 'role-uuid',
      code: 'accountant',
      scopeKind: 'organization',
    });
    repo.findPendingByOrgAndContact.mockResolvedValue(null);
    repo.create.mockImplementation(async (_ctx, input) => {
      const counterBuffer = Buffer.alloc(8);
      const expectedHash = createHmac('sha256', SECRET)
        .update(counterBuffer)
        .digest('hex');
      return makeRow();
    });

    const result = await useCase.execute(makeCtx(), 'org-uuid', baseInput);

    expect(result.invitationId).toBe('inv-uuid');
    expect(result.token).toBeTruthy();
    expect(result.token.length).toBeGreaterThanOrEqual(40);
    expect(result.previewUrl).toContain('/invitations/');
    expect(result.previewUrl).toContain(result.token);

    // Le hash persisté correspond au HMAC du token retourné.
    const createArgs = repo.create.mock.calls[0][1];
    const expectedHash = createHmac('sha256', SECRET)
      .update(result.token)
      .digest('hex');
    expect(createArgs.tokenHash).toBe(expectedHash);
    expect(createArgs.tokenHash).not.toBe(result.token); // jamais en clair
  });
});
