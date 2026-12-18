/**
 * Rôle : Cas d'usage « attribuer un rôle plateforme à un utilisateur »
 * — orchestre les vérifications d'existence, la révocation de
 * l'assignation active précédente (le cas échéant), l'INSERT de la
 * nouvelle assignation, et la journalisation dans `audit_events`.
 *
 * ⚠️ **Append-only + upsert sémantique** :
 *    - Si une assignation **active** existe déjà pour le couple
 *      `(userId, roleId)`, elle est **révoquée** (`revoked_at = now()`,
 *      `revoked_by = ctx.userId`) AVANT la création de la nouvelle.
 *    - L'INSERT ensuite est un simple `INSERT` (pas de `ON CONFLICT`).
 *    - Le comportement net : l'utilisateur se retrouve avec **exactement
 *      une** assignation active pour ce rôle (la nouvelle), et un
 *      historique d'audit (l'ancienne révocation reste en base).
 *
 * ⚠️ **Anti-doublon — deux niveaux** :
 *    - **Applicatif** : `findActiveByUser` + filtre `roleId` → révocation
 *      si présente. Ce chemin évite 23505 en séquence.
 *    - **DB (race)** : si deux admins assignent le même rôle
 *      simultanément, les deux peuvent révoquer l'ancienne (l'un est
 *      no-op car déjà révoquée), mais l'un des deux INSERT échouera en
 *      SQLSTATE 23505 sur `platform_role_assignments_active_key` →
 *      **409 Conflict** via le filtre global. C'est correct : c'est le
 *      scénario où deux admins s'écrasent mutuellement, le second voit
 *      son opération refusée.
 *
 * ⚠️ **Pas de transaction partagée (dette technique documentée)** :
 *    Le use-case exécute 3 opérations séquentielles (revoke, create,
 *    audit). Si `create` échoue après un `revoke` réussi, l'ancienne
 *    assignation est perdue sans remplacement. Récupérable par un admin
 *    (relancer l'assignation), mais pas trivial. Une transaction
 *    partagée via `runner.run()` supprimerait cette fenêtre — hors
 *    périmètre Vague 4 (même pattern que `AcceptInvitationUseCase`).
 *    Documenté ici pour traçabilité.
 *
 * ⚠️ **Journalisation obligatoire (best-effort)** :
 *    Un événement `platform_role.assigned` est inséré dans `audit_events`
 *    pour chaque exécution réussie. Si l'INSERT d'audit échoue (panne,
 *    contrainte), le use-case **ne lève PAS d'exception** — l'assignation
 *    métier a réussi, l'audit est un side-effect. Un log WARN est émis.
 *
 * ⚠️ **`grantedBy` = `ctx.userId`** — jamais fourni par le client. Le
 *    body Zod (`CreatePlatformRoleAssignmentSchema`) n'expose PAS ce
 *    champ, ce qui empêche un admin de falsifier la traçabilité.
 *
 * ⚠️ **Vérification du rôle `scope_kind`** :
 *    `RolesRepository.findById` charge le rôle cible et le use-case
 *    rejette avec **400 `roles.not_platform_scope`** si
 *    `scopeKind !== 'platform'`. Cette vérification est **redondante**
 *    avec le trigger DB `platform_role_assignments_scope` (qui retourne
 *    SQLSTATE 23514 → 409), mais produit un **message d'erreur plus
 *    clair** côté client (400 vs 409, code spécifique).
 *
 * ⚠️ **Vérification du statut user** :
 *    Seul `status = 'active'` est autorisé. Les autres statuts
 *    (`pending_verification`, `locked`, `disabled`, `anonymized`)
 *    retournent **400 `users.not_active`** avec le statut actuel dans
 *    le message.
 *
 * Dépend de :
 *   - `../permissions/permissions.repository.ts` — non utilisé
 *     directement (les permissions viennent du rôle, pas du use-case)
 *   - `../roles/roles.repository.ts` (`findById`, type `RolesRow`)
 *   - `../platform-role-assignments/platform-role-assignments.repository.ts`
 *     (`findActiveByUser`, `create`, `revoke`,
 *     type `PlatformRoleAssignmentsRow`)
 *   - `../platform-role-assignments/platform-role-assignments.dto.ts`
 *     (`CreatePlatformRoleAssignmentDto`, `PlatformRoleAssignmentResponse`)
 *   - `apps/api/src/features/auth/users/users.repository.ts`
 *     (`findById`, type `UserRow`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContextRunner`)
 *
 * Ressources DB touchées :
 *   - `users` (SELECT)
 *   - `roles` (SELECT)
 *   - `platform_role_assignments` (SELECT + UPDATE + INSERT)
 *   - `audit_events` (INSERT best-effort)
 *
 * Migrations d'origine :
 *   - `0002_identity`
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { TenantContextRunner } from '../../../database/tenant-context';
import { UsersRepository } from '../../auth/users/users.repository';
import type {
  CreatePlatformRoleAssignmentDto,
  PlatformRoleAssignmentResponse,
} from '../platform-role-assignments/platform-role-assignments.dto';
import {
  PlatformRoleAssignmentsRepository,
  type PlatformRoleAssignmentsRow,
} from '../platform-role-assignments/platform-role-assignments.repository';
import { RolesRepository } from '../roles/roles.repository';

@Injectable()
export class AssignPlatformRoleUseCase {
  private readonly logger = new Logger(AssignPlatformRoleUseCase.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly roles: RolesRepository,
    private readonly assignments: PlatformRoleAssignmentsRepository,
    private readonly runner: TenantContextRunner,
  ) {}

  /**
   * Attribue un rôle plateforme à un utilisateur.
   *
   * Séquence :
   *   1. Valide `ctx.userId` (SessionGuard).
   *   2. Charge et valide l'utilisateur cible (`findById` + status active).
   *   3. Charge et valide le rôle cible (`findById` + scope platform).
   *   4. Cherche une assignation active existante pour ce couple ;
   *      si présente, la révoque.
   *   5. Crée la nouvelle assignation (`grantedBy = ctx.userId`).
   *   6. Journalise `platform_role.assigned` dans `audit_events`
   *      (best-effort).
   *
   * @param ctx   Contexte requête (`userId` + `correlationId` requis)
   * @param input Body validé par `CreatePlatformRoleAssignmentSchema`
   *              (reason ≥ 5 chars via CHECK DB + Zod)
   * @returns La nouvelle assignation mappée au DTO public
   *
   * @throws InternalServerErrorException (500) si `ctx.userId` est null
   *         (bug de câblage — SessionGuard absent)
   * @throws NotFoundException (404) si l'utilisateur cible ou le rôle
   *         n'existe pas
   * @throws BadRequestException (400) si l'utilisateur n'est pas
   *         `active`, ou si le rôle n'est pas `scope_kind = 'platform'`
   * @throws ConflictException (409 via le filtre global) si une course
   *         concurrente fait échouer le `create` en SQLSTATE 23505
   */
  async execute(
    ctx: RequestContext,
    input: CreatePlatformRoleAssignmentDto,
  ): Promise<PlatformRoleAssignmentResponse> {
    // ── 1. Garde-fou SessionGuard ────────────────────────────────────
    if (!ctx.userId) {
      throw new InternalServerErrorException(
        'AssignPlatformRoleUseCase : userId manquant (SessionGuard ?)',
      );
    }
    const grantedBy = ctx.userId;

    // ── 2. Vérifie l'utilisateur cible ───────────────────────────────
    const user = await this.users.findById(ctx, input.userId);
    if (!user) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Utilisateur introuvable',
        status: 404,
        detail: `Aucun utilisateur avec l’identifiant ${input.userId}.`,
        code: 'users.not_found',
      });
    }
    if (user.status !== 'active') {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/bad-request',
        title: 'Utilisateur non actif',
        status: 400,
        detail:
          `L’utilisateur ${input.userId} est dans le statut « ` +
          `${user.status} ». Seuls les comptes « active » peuvent ` +
          `recevoir un rôle plateforme.`,
        code: 'users.not_active',
      });
    }

    // ── 3. Vérifie le rôle cible ─────────────────────────────────────
    const role = await this.roles.findById(ctx, input.roleId);
    if (!role) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Rôle introuvable',
        status: 404,
        detail: `Aucun rôle avec l’identifiant ${input.roleId}.`,
        code: 'roles.not_found',
      });
    }
    if (role.scopeKind !== 'platform') {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/bad-request',
        title: 'Rôle non plateforme',
        status: 400,
        detail:
          `Le rôle ${role.code} est de portée « ${role.scopeKind} ». ` +
          `Seuls les rôles de portée « platform » peuvent être attribués ` +
          `via platform_role_assignments.`,
        code: 'roles.not_platform_scope',
      });
    }

    // ── 4. Révocation de l'assignation active existante ──────────────
    //    Révoque l'éventuelle assignation active pour ce couple
    //    (userId, roleId). Si elle n'existe pas, no-op. Si une race
    //    concurrente a déjà révoqué la row, revoke() retourne null —
    //    le create suivant échouera en 23505 si l'autre admin a déjà
    //    créé → 409 par le filtre.
    const active = await this.assignments.findActiveByUser(ctx, input.userId);
    const existing = active.find((a) => a.roleId === input.roleId);
    let revokedPrevious: { id: string; reason: string } | null = null;

    if (existing) {
      const revoked = await this.assignments.revoke(
        ctx,
        existing.id,
        grantedBy,
        'Re-assigned via AssignPlatformRoleUseCase',
      );
      if (revoked) {
        revokedPrevious = { id: existing.id, reason: existing.reason };
        this.logger.log(
          `Rôle plateforme ${role.code} révoqué pour user=${input.userId} ` +
            `(assignment=${existing.id}) avant ré-attribution`,
        );
      } else {
        // Race : quelqu'un a révoqué entre findActiveByUser et revoke.
        // On continue — le create échouera en 23505 si un autre admin
        // a déjà créé, ce qui est le bon comportement.
        this.logger.warn(
          `revoke() a retourné null pour assignment=${existing.id} ` +
            `(race possible) — on tente le create quand même`,
        );
      }
    }

    // ── 5. INSERT de la nouvelle assignation ─────────────────────────
    //    Si une race concurrente a créé une assignation entre le
    //    revoke et le create, la DB rejette en SQLSTATE 23505 sur
    //    platform_role_assignments_active_key → 409 via le filtre.
    const assignment = await this.assignments.create(ctx, {
      userId: input.userId,
      roleId: input.roleId,
      reason: input.reason,
      grantedBy,
    });

    // ── 6. Journalisation audit (best-effort, jamais bloquante) ──────
    await this.auditGrant(ctx, {
      roleId: role.id,
      roleCode: role.code,
      userId: input.userId,
      reason: input.reason,
      assignmentId: assignment.id,
      revokedPrevious,
    });

    this.logger.log(
      `Rôle plateforme ${role.code} attribué à user=${input.userId} ` +
        `(assignment=${assignment.id}, by=${grantedBy})`,
    );

    // ── 7. Mapping DTO ──────────────────────────────────────────────
    return this.toResponse(assignment);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Insère une ligne `audit_events` pour tracer l'attribution
   * (best-effort).
   *
   * Le trigger `audit_events_chain` calcule automatiquement
   * `prev_hash` et `row_hash` — le use-case n'a pas à s'en soucier.
   *
   * ⚠️ **Une erreur d'audit ne fait JAMAIS échouer l'attribution**
   *    (l'INSERT dans `platform_role_assignments` est déjà commit).
   *    Un log WARN est émis pour tracer la perte d'audit.
   *
   * ⚠️ **`organization_id = null`** — l'événement est plateforme-level
   *    (pas org-scoped). Le `ctx.organizationId` du requérant n'est
   *    PAS propagé — un admin qui assigne en étant dans un contexte
   *    org ne crée pas un audit attribué à cette org.
   *
   * @param ctx       Contexte requête (`userId`, `correlationId`)
   * @param meta      Métadonnées structurées (role, user, revocation)
   */
  private async auditGrant(
    ctx: RequestContext,
    meta: {
      roleId: string;
      roleCode: string;
      userId: string;
      reason: string;
      assignmentId: string;
      revokedPrevious: { id: string; reason: string } | null;
    },
  ): Promise<void> {
    try {
      await this.runner.run(
        { userId: ctx.userId, organizationIds: ctx.organizationIds },
        async (q) => {
          await q.query(
            `INSERT INTO audit_events
               (actor_type, actor_user_id, organization_id, action,
                object_type, object_id, outcome, reason, correlation_id,
                ip_address, metadata)
             VALUES
               ('user', $1, NULL, 'platform_role.assigned',
                'platform_role_assignment', $2, 'success', $3, $4,
                NULL, $5::jsonb)`,
            [
              ctx.userId,
              meta.assignmentId,
              meta.reason,
              ctx.correlationId,
              JSON.stringify({
                roleId: meta.roleId,
                roleCode: meta.roleCode,
                userId: meta.userId,
                assignmentId: meta.assignmentId,
                revokedPrevious: meta.revokedPrevious,
              }),
            ],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Audit platform_role.assigned ignoré : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Mappe une row `platform_role_assignments` vers
   * `PlatformRoleAssignmentResponse`.
   *
   * ⚠️ **Conversion `Date → string`** — `grantedAt` et `revokedAt`
   *    sont `Date | null` en row, `string | null` (ISO 8601) en DTO.
   *    La conversion est faite via `.toISOString()`.
   *
   * ⚠️ **`revokedAt` / `revokedBy`** — seront `null` pour une
   *    assignation fraîchement créée (le use-case ne révoque jamais
   *    la row qu'il vient de créer).
   */
  private toResponse(
    row: PlatformRoleAssignmentsRow,
  ): PlatformRoleAssignmentResponse {
    return {
      id: row.id,
      userId: row.userId,
      roleId: row.roleId,
      reason: row.reason,
      grantedBy: row.grantedBy,
      grantedAt: row.grantedAt.toISOString(),
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      revokedBy: row.revokedBy,
    };
  }
}
