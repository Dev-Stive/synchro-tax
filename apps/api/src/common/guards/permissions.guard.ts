/**
 * Rôle : Vérifie la permission déclarée via `@RequirePermission('code')`
 * contre `v_user_effective_permissions` (scopée par organisation et période),
 * et audite tout refus dans `audit_events`.
 *
 * Dépend de :
 *   - apps/api/src/common/decorators/require-permission.decorator.ts
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *   - apps/api/src/common/guards/organization.guard.ts (doit être exécuté AVANT)
 *   - apps/api/src/database/tenant-context.ts (TenantContextRunner)
 *
 * Ressources DB touchées : v_user_effective_permissions, audit_events
 *
 * À respecter :
 *   - Lit `PERMISSION_METADATA_KEY` via `Reflector.getAllAndOverride` :
 *     la métadonnée de la MÉTHODE gagne sur celle de la CLASSE.
 *   - Aucune métadonnée → no-op (route publique pour l'utilisateur authentifié).
 *   - `v_user_effective_permissions` filtre déjà les `access_grants` révoqués
 *     et expirés — pas besoin de re-vérifier en JS.
 *   - Refus → 403 (jamais 401 : l'utilisateur EST authentifié) + audit
 *     `audit_events` (action=`access.denied`, outcome=`denied`).
 *   - L'audit de refus est BEST-EFFORT : si l'INSERT échoue, on ne bloque
 *     pas le 403 (qui est la vraie réponse de sécurité).
 *   - Ne jamais exposer dans la réponse la liste des permissions manquantes.
 *
 * Migrations d'origine : 0009_platform
 */

import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { TenantContextRunner } from '../../database/tenant-context';
import { getOrInitContext } from '../decorators/current-context.decorator';
import { PERMISSION_METADATA_KEY } from '../decorators/require-permission.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Ligne retournée par `v_user_effective_permissions` — on ne charge que
 * `permission_code` (la vue filtre déjà par user+org+période).
 */
interface PermissionRow {
  permission_code: string;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger(PermissionsGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly runner: TenantContextRunner,
  ) {}

  /**
   * Vérifie que l'utilisateur possède TOUTES les permissions requises.
   *
   * @param context Contexte d'exécution Nest
   * @returns `true` si autorisé ou si aucune métadonnée
   * @throws ForbiddenException si une permission manque
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // ── Bypass @Public() ────────────────────────────────────────────────
    if (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }

    // ── 1. Lit la métadonnée (méthode > classe) ────────────────────────
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSION_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const ctx = getOrInitContext(req);

    // ── 2. Route self-scoped (`/me/*`, `/portal/*`) : OrganizationGuard n'a
    //       pas posé `membershipId` (pas de `:organizationId` dans le path).
    //       ⚠️ Ne PAS tester `ctx.organizationId === null` seul — SessionGuard
    //       le pose depuis `user_sessions.organization_id` dès qu'on a ouvert
    //       la session via `<slug>.guc.cm/login`. Le flag fiable est
    //       `membershipId`. `organizationId` est ajouté ici uniquement pour
    //       le narrowing TypeScript (`string | null` → `string`).
    if (
      ctx.membershipId === null ||
      ctx.organizationId === null ||
      ctx.userId === null
    ) {
      this.logger.debug(
        `PermissionsGuard sans organisation (membershipId=null) : ` +
          `${required.join(', ')} ignorées`,
      );
      return true;
    }

    // ── 3. Charge les permissions effectives pour cette org ────────────
    const granted = await this.loadEffectivePermissions(
      ctx.userId,
      ctx.organizationId,
      ctx.organizationIds,
    );

    // ── 4. Vérifie que TOUTES les permissions sont présentes ───────────
    const missing = required.filter((p) => !granted.has(p));
    if (missing.length === 0) {
      return true;
    }

    // ── 5. Audite le refus (best-effort) puis 403 ──────────────────────
    await this.auditDenial(ctx, required, missing, req);

    // Message nu : le filtre global localise `errors.forbidden.title/detail`
    throw new ForbiddenException();
  }

  /**
   * Charge les permissions effectives via `v_user_effective_permissions`.
   *
   * La vue filtre déjà :
   *   - les `access_grants` révoqués ou hors période,
   *   - les rôles expirés (valid_until),
   *   - l'appartenance active.
   *
   * @param userId          UUID de l'utilisateur
   * @param organizationId  UUID de l'organisation cible
   * @param organizationIds Toutes les orgs accessibles (contexte RLS)
   * @returns Set des codes de permission
   */
  private async loadEffectivePermissions(
    userId: string,
    organizationId: string,
    organizationIds: string[],
  ): Promise<Set<string>> {
    const rows = await this.runner.run(
      { userId, organizationIds },
      async (q) => {
        const { rows: data } = await q.query<PermissionRow>(
          `SELECT DISTINCT permission_code
             FROM v_user_effective_permissions
            WHERE user_id = $1
              AND organization_id = $2`,
          [userId, organizationId],
        );
        return data;
      },
    );
    return new Set(rows.map((r) => r.permission_code));
  }

  /**
   * Insère une ligne `audit_events` pour tracer le refus.
   *
   * Best-effort : une erreur d'audit ne doit pas empêcher le 403.
   * Le trigger `audit_events_chain` calcule `prev_hash` et `row_hash`.
   *
   * @param ctx     Contexte de la requête (pour user, org, corrélation)
   * @param required Permissions requises
   * @param missing  Permissions manquantes
   * @param req      Requête Express (pour IP et path)
   */
  private async auditDenial(
    ctx: ReturnType<typeof getOrInitContext>,
    required: readonly string[],
    missing: readonly string[],
    req: Request,
  ): Promise<void> {
    try {
      await this.runner.run(
        {
          userId: ctx.userId,
          organizationIds: ctx.organizationIds,
        },
        async (q) => {
          await q.query(
            `INSERT INTO audit_events
               (actor_type, actor_user_id, organization_id, action,
                object_type, object_id, outcome, reason, correlation_id,
                ip_address, metadata)
             VALUES
               ('user', $1, $2, 'access.denied',
                'permission', $3, 'denied', $4, $5,
                $6, $7::jsonb)`,
            [
              ctx.userId,
              ctx.organizationId,
              required.join(','),
              `missing: ${missing.join(',')}`,
              ctx.correlationId,
              req.ip ?? null,
              JSON.stringify({
                method: req.method,
                path: req.originalUrl ?? req.url,
                required,
                missing,
              }),
            ],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Audit refus access.denied ignoré : ${(err as Error).message}`,
      );
    }
  }
}
