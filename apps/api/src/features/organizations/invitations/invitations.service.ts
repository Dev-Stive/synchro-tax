/**
 * Rôle : Règles d'application de `invitations` (côté **admin** —
 * self-service org-scoped). Les flux publics (preview, accept) sont
 * portés par `PreviewInvitationUseCase` et `AcceptInvitationUseCase`
 * qui orchestrent plusieurs services (organizations, memberships,
 * business-parties) et bypass RLS. Ce service ne fait que du CRUD
 * org-scoped.
 *
 * ⚠️ **La création d'invitation ne passe PAS par ce service** :
 *    `InviteMemberUseCase` l'orchestre (validation du rôle, envoi du
 *    jeton par notification, audit).
 *
 * Dépend de :
 *   - `apps/api/src/features/organizations/invitations/invitations.repository.ts`
 *   - `apps/api/src/features/organizations/invitations/invitations.dto.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `invitations` (via repository).
 *
 * À implémenter :
 *   - `findById(ctx, id)` → 404 si absent
 *   - `list(ctx, query)` → filtre `kind` / `status` / curseur
 *   - `update(ctx, id, dto)` → period/expiry uniquement
 *   - `revoke(ctx, id)` → soft-revoke, 404 si déjà consommée
 *
 * À respecter :
 *   - Aucun SQL — tout est délégué au repository.
 *   - L'appartenance à l'org est vérifiée par RLS (`ctx.organizationIds`) —
 *     le service ne duplique pas le contrôle.
 *   - `update` n'autorise PAS la modification de `kind`, `invitee*`,
 *     `roleId`, `tokenHash`, `invitedBy` — seulement `periodFrom`,
 *     `periodTo`, `expiresInSeconds`.
 *   - `revoke` est idempotent (re-révoquer une invitation révoquée → 404,
 *     même traitement que « introuvable »).
 *   - Les erreurs renvoyées sont typées (`NotFoundException`,
 *     `ConflictException`) — le filtre `ProblemDetailsFilter` les convertit
 *     en RFC 9457.
 *
 * Migration d'origine : 0003_organizations_access, 0024_organization_marketplace
 */

import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListInvitationsQuery,
  UpdateInvitationsDto,
} from './invitations.dto';
import {
  InvitationsRepository,
  type InvitationsRow,
} from './invitations.repository';

@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(private readonly repo: InvitationsRepository) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne une invitation par ID.
   *
   * @throws NotFoundException (404) si introuvable ou hors périmètre org
   */
  async findById(ctx: TenantContext, id: string): Promise<InvitationsRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Invitation introuvable',
        status: 404,
        detail: 'Aucune invitation ne correspond à cet identifiant.',
        code: 'invitations.not_found',
      });
    }
    return row;
  }

  /**
   * Liste paginée des invitations accessibles à l'utilisateur courant
   * (`ctx.organizationIds` — RLS). Aucune option « all orgs » : le filtrage
   * est fait par la policy.
   *
   * @param ctx   Contexte tenant
   * @param query Filtres (`kind`, `status`, `cursor`, `limit`)
   */
  async list(
    ctx: TenantContext,
    query: ListInvitationsQuery,
  ): Promise<InvitationsRow[]> {
    return this.repo.list(ctx, {
      kind: query.kind,
      status: query.status,
      cursor: query.cursor,
      limit: query.limit,
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MISE À JOUR
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Met à jour `periodFrom` / `periodTo` / `expiresInSeconds`. Aucun autre
   * champ n'est modifiable (le `kind`, les contacts et le rôle sont
   * immuables — pour changer, révoquer + recréer).
   *
   * @throws NotFoundException (404) si introuvable
   * @throws ConflictException (409) si déjà acceptée/révoquée/expirée
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateInvitationsDto,
  ): Promise<InvitationsRow> {
    const existing = await this.findById(ctx, id);
    this.assertPending(existing, 'update');

    const updated = await this.repo.updatePeriod(ctx, id, dto);
    if (!updated) {
      // Course : acceptée entre findById et updatePeriod.
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Invitation déjà consommée',
        status: 409,
        detail: 'Cette invitation a été acceptée ou révoquée entre-temps.',
        code: 'invitations.not_pending',
      });
    }

    this.logger.log(
      `Invitation mise à jour (id=${id}, org=${updated.organizationId})`,
    );
    return updated;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RÉVOCATION
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Révoque une invitation non consommée.
   *
   * Soft-revoke : `revoked_at = now()`. Idempotent dans le sens où une
   * invitation déjà révoquée/acceptée retourne 404 (même traitement que
   * « introuvable » — ne pas révéler l'état).
   *
   * @throws NotFoundException (404) si introuvable ou déjà consommée
   */
  async revoke(ctx: TenantContext, id: string): Promise<InvitationsRow> {
    const revoked = await this.repo.revoke(ctx, id);
    if (!revoked) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Invitation introuvable',
        status: 404,
        detail:
          'Aucune invitation active ne correspond à cet identifiant ' +
          '(déjà acceptée ou révoquée ?).',
        code: 'invitations.not_found',
      });
    }

    this.logger.log(
      `Invitation révoquée (id=${id}, org=${revoked.organizationId})`,
    );
    return revoked;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie que l'invitation est encore actionnable (ni acceptée, ni
   * révoquée, ni expirée). Lève `ConflictException` sinon.
   */
  private assertPending(row: InvitationsRow, action: string): void {
    const now = Date.now();
    if (row.acceptedAt !== null) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Invitation déjà acceptée',
        status: 409,
        detail: `Impossible de ${action} : invitation déjà acceptée.`,
        code: 'invitations.already_accepted',
      });
    }
    if (row.revokedAt !== null) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Invitation révoquée',
        status: 409,
        detail: `Impossible de ${action} : invitation révoquée.`,
        code: 'invitations.revoked',
      });
    }
    if (row.expiresAt.getTime() <= now) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Invitation expirée',
        status: 409,
        detail: `Impossible de ${action} : invitation expirée.`,
        code: 'invitations.expired',
      });
    }
  }
}
