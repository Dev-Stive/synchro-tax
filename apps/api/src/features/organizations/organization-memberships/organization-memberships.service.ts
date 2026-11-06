/**
 * Rôle : Règles métier de `organization_memberships`. **Aucune méthode
 * `create`** — la création d'un membership passe exclusivement par
 * `AcceptInvitationUseCase` (flux d'invitation obligatoire, consentement
 * RGPD).
 *
 * ⚠️ **Transitions de statut** validées en JS avant l'UPDATE :
 *
 *      active    ↔ suspended   (réversible)
 *      active    → revoked     (terminal)
 *      suspended → revoked     (terminal)
 *      revoked   → ∅           (aucune)
 *
 * ⚠️ **Dernier org_owner** : la révocation du dernier propriétaire est
 *    rejetée par le trigger DB `organization_memberships_keep_owner`
 *    (SQLSTATE 23514) → mappé 409 par le filtre global. Pas de
 *    pré-check applicatif pour éviter les race conditions.
 *
 * Dépend de :
 *   - `./organization-memberships.repository.ts`
 *   - `./organization-memberships.dto.ts`
 *
 * Migrations d'origine : `0003_organizations_access`
 */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type {
  ListMembershipsQuery,
  ListMembershipsResponseDto,
  MembershipResponse,
  MembershipStatus,
  UpdateMembershipStatusDto,
} from './organization-memberships.dto';
import {
  OrganizationMembershipsRepository,
  type OrganizationMembershipsRow,
} from './organization-memberships.repository';

/**
 * Table de transitions autorisées. Une cible absente = transition
 * refusée (400). `revoked` est **terminal** — pas de résurrection.
 */
const MEMBERSHIP_TRANSITIONS: Record<
  MembershipStatus,
  ReadonlySet<MembershipStatus>
> = {
  active: new Set(['suspended', 'revoked']),
  suspended: new Set(['active', 'revoked']),
  revoked: new Set([]),
};

@Injectable()
export class OrganizationMembershipsService {
  private readonly logger = new Logger(OrganizationMembershipsService.name);

  constructor(private readonly repo: OrganizationMembershipsRepository) {}

  /**
   * Liste paginée des memberships de l'organisation courante.
   * Par défaut, retourne TOUS les statuts (y compris suspendus/révoqués).
   */
  async list(
    ctx: RequestContext,
    query: ListMembershipsQuery,
  ): Promise<ListMembershipsResponseDto> {
    const orgId = this.requireOrgId(ctx);
    const { rows, nextCursor } = await this.repo.listByOrganization(
      ctx,
      orgId,
      query,
    );
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  /**
   * Bascule le statut (suspend / réactive). Utiliser `revoke()` pour
   * une révocation terminale.
   *
   * @throws NotFoundException (404) si le membership est introuvable
   * @throws BadRequestException (400) si la transition n'est pas dans
   *         `MEMBERSHIP_TRANSITIONS`
   * @throws ConflictException (409) si la cible est déjà `revoked`
   *         (garde-fou SQL du repo)
   */
  async updateStatus(
    ctx: RequestContext,
    id: string,
    dto: UpdateMembershipStatusDto,
  ): Promise<MembershipResponse> {
    this.requireOrgId(ctx);

    const existing = await this.repo.findById(ctx, id);
    if (!existing) throw this.notFound();

    const allowed = MEMBERSHIP_TRANSITIONS[existing.status];
    if (!allowed.has(dto.status)) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/bad-request',
        title: 'Transition de statut invalide',
        status: 400,
        detail: `Transition ${existing.status} → ${dto.status} interdite.`,
        code: 'memberships.invalid_transition',
      });
    }

    const row = await this.repo.updateStatus(ctx, id, dto.status);
    if (!row) throw this.notFound('modifié entre-temps');
    this.logger.log(
      `Membership ${existing.status} → ${dto.status} (id=${id}, org=${ctx.organizationId})`,
    );
    return this.toResponse(row);
  }

  /**
   * Révoque un membership (terminal).
   *
   * ⚠️ **Le dernier `org_owner` actif ne peut pas être révoqué** — le
   *    trigger DB `organization_memberships_keep_owner` lève 23514 →
   *    mappé 409.
   *
   * @throws NotFoundException (404) si introuvable ou déjà révoqué
   * @throws ConflictException (409) si l'org perdrait son dernier owner
   */
  async revoke(ctx: RequestContext, id: string): Promise<MembershipResponse> {
    this.requireOrgId(ctx);
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'OrganizationMembershipsService : userId manquant (SessionGuard ?)',
      );
    }

    const row = await this.repo.revoke(ctx, id, ctx.userId);
    if (!row) throw this.notFound('déjà révoqué ou introuvable');
    this.logger.log(
      `Membership révoqué (id=${id}, org=${ctx.organizationId}, by=${ctx.userId})`,
    );
    return this.toResponse(row);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  private requireOrgId(ctx: RequestContext): string {
    if (!ctx.organizationId) {
      throw new InternalServerErrorException(
        'OrganizationMembershipsService : organizationId manquant. ' +
          'Le contrôleur doit être protégé par @UseGuards(OrganizationGuard).',
      );
    }
    return ctx.organizationId;
  }

  private notFound(reason = 'introuvable'): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Membership introuvable',
      status: 404,
      detail: `Aucun membership ne correspond à cet ID (${reason}).`,
      code: 'memberships.not_found',
    });
  }

  private toResponse(row: OrganizationMembershipsRow): MembershipResponse {
    return {
      id: row.id,
      organizationId: row.organizationId,
      userId: row.userId,
      status: row.status,
      joinedAt: row.joinedAt.toISOString(),
      revokedAt: row.revokedAt?.toISOString() ?? null,
      revokedBy: row.revokedBy,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
