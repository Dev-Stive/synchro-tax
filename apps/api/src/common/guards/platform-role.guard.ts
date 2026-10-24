/**
 * Rôle : Réserve les routes `/v1/platform/*` aux utilisateurs ayant un rôle
 * de plateforme actif (`platform_role_assignments.revoked_at IS NULL` +
 * `roles.scope_kind = 'platform'`). Aucun droit métier n'en découle.
 *
 * Dépend de :
 *   - apps/api/src/database/tenant-context.ts (TenantContextRunner)
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *   - apps/api/src/common/guards/session.guard.ts (doit être exécuté AVANT)
 *
 * Ressources DB touchées : platform_role_assignments, roles, audit_events
 *
 * À respecter :
 *   - Rôle de plateforme ≠ droit métier : ce guard ne fait que valider
 *     l'accès aux outils plateforme (gestion users, validateurs de règles,
 *     support). Les permissions fines (`platform.manage_users`, etc.) sont
 *     vérifiées séparément par `PermissionsGuard` via `@RequirePermission`.
 *   - Refus → 403 nu : le filtre global localise
 *     `errors.forbidden.title/detail`.
 *   - Refus audité dans `audit_events` (action=`platform.access_denied`,
 *     outcome=`denied`). BEST-EFFORT : un échec d'audit ne bloque pas le 403.
 *   - Aucun `organizationId` n'est posé : les routes plateforme ne sont
 *     pas scopées organisation (les `platform_role_assignments` sont
 *     globaux, sans org).
 *
 * Migrations d'origine : 0003_organizations_access
 */

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import { TenantContextRunner } from '../../database/tenant-context';
import { getOrInitContext } from '../decorators/current-context.decorator';

/**
 * Ligne retournée par la jointure `platform_role_assignments JOIN roles`.
 */
interface PlatformRoleRow {
  assignment_id: string;
  role_code: string;
}

@Injectable()
export class PlatformRoleGuard implements CanActivate {
  private readonly logger = new Logger(PlatformRoleGuard.name);

  constructor(private readonly runner: TenantContextRunner) {}

  /**
   * Vérifie que l'utilisateur possède au moins un rôle plateforme actif.
   *
   * @param context Contexte d'exécution Nest
   * @returns `true` si autorisé
   * @throws UnauthorizedException si `SessionGuard` n'a pas posé `userId`
   * @throws ForbiddenException si aucun rôle plateforme actif
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const ctx = getOrInitContext(req);

    if (ctx.userId === null) {
      throw new UnauthorizedException();
    }

    // ── Charge les rôles plateforme actifs de l'utilisateur ────────────
    const rows = await this.runner.run(
      { userId: ctx.userId, organizationIds: ctx.organizationIds },
      async (q) => {
        const { rows: data } = await q.query<PlatformRoleRow>(
          `SELECT pra.id AS assignment_id, r.code AS role_code
             FROM platform_role_assignments pra
             JOIN roles r ON r.id = pra.role_id
            WHERE pra.user_id = $1
              AND pra.revoked_at IS NULL
              AND r.scope_kind = 'platform'
              AND r.is_system = TRUE`,
          [ctx.userId],
        );
        return data;
      },
    );

    if (rows.length === 0) {
      this.logger.debug(
        `Refus plateforme : user=${ctx.userId} sans rôle actif`,
      );
      await this.auditDenial(ctx, req);
      throw new ForbiddenException();
    }

    return true;
  }

  /**
   * Trace le refus dans `audit_events`. Best-effort.
   *
   * @param ctx Contexte de la requête
   * @param req Requête Express (pour IP et path)
   */
  private async auditDenial(
    ctx: ReturnType<typeof getOrInitContext>,
    req: Request,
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
               ('user', $1, NULL, 'platform.access_denied',
                'platform_route', $2, 'denied', $3, $4,
                $5, $6::jsonb)`,
            [
              ctx.userId,
              req.originalUrl ?? req.url,
              'no active platform role',
              ctx.correlationId,
              req.ip ?? null,
              JSON.stringify({
                method: req.method,
                path: req.originalUrl ?? req.url,
              }),
            ],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Audit refus platform.access_denied ignoré : ${(err as Error).message}`,
      );
    }
  }
}
