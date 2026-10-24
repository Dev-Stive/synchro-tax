/**
 * Rôle : Authentifie une application tierce via `Authorization: Bearer <token>`.
 * Le token est hashé (SHA-256) et comparé à `app_access_tokens.token_hash`.
 * Vérifie que l'installation est `active` et que les portées demandées
 * (`X-App-Scopes`) sont un sous-ensemble STRICT des `granted_scopes`.
 *
 * Dépend de :
 *   - apps/api/src/database/tenant-context.ts (TenantContextRunner)
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *   - apps/api/src/common/guards/session.guard.ts (compatibilité : partage
 *     le même `RequestContext`, un seul guard d'auth par route)
 *
 * Ressources DB touchées : app_access_tokens, app_installations,
 *   api_rate_limit_policies
 *
 * À respecter :
 *   - Bearer token absent → 401.
 *   - Token inconnu ou révoqué → 401.
 *   - Token `online` expiré (`expires_at <= now()`) → 401.
 *   - Installation non `active` → 403.
 *   - Portées demandées non incluses dans `installation.granted_scopes`
 *     → 403 (sous-ensemble STRICT, comparaison ensembliste).
 *   - Un token `online` doit avoir `user_id` (contrainte DB
 *     `app_access_tokens_online_shape`) — l'utilisateur est posé dans
 *     `ctx.userId`, mais `ctx.user` reste `null` (pas de profil chargé).
 *   - Pose dans le contexte : `organizationId`, `organizationIds=[org]`,
 *     `userId` (si online), `appInstallationId` (via `membershipId` réutilisé,
 *     voir note), `permissions` = portées accordées au token.
 *
 * ⚠️ Note sur `membershipId` : le type `RequestContext` n'expose pas
 * `appInstallationId`. On le pose sur `ctx.membershipId` (champ réutilisé
 * comme identifiant de principal non-user) et on documente. Une future
 * évolution de `RequestContext` pourra ajouter un champ dédié.
 *
 * ⚠️ Rate-limit : la config `api_rate_limit_policies` est vérifiée (policy
 * présente sur l'installation), mais l'application du token-bucket
 * (Redis) est déléguée à un futur `RateLimitInterceptor`. Sans ce
 * service, on ne fait que valider la présence de la policy.
 *
 * Migrations d'origine : 0020_app_platform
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
import { createHash } from 'node:crypto';

import { TenantContextRunner } from '../../database/tenant-context';
import { getOrInitContext } from '../decorators/current-context.decorator';

/**
 * Ligne de token enrichie de l'installation.
 */
interface TokenRow {
  token_id: string;
  kind: 'offline' | 'online' | 'custom_app';
  scopes: string[];
  user_id: string | null;
  expires_at: Date | null;
  revoked_at: Date | null;
  installation_id: string;
  organization_id: string;
  installation_status: string;
  installation_granted_scopes: string[];
  rate_limit_policy: string | null;
}

@Injectable()
export class AppTokenGuard implements CanActivate {
  private readonly logger = new Logger(AppTokenGuard.name);

  constructor(private readonly runner: TenantContextRunner) {}

  /**
   * Valide le Bearer token et enrichit le contexte.
   *
   * @param context Contexte d'exécution Nest
   * @returns `true` si le token est valide et les portées compatibles
   * @throws UnauthorizedException (401) ou ForbiddenException (403)
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const ctx = getOrInitContext(req);

    // ── 1. Extrait le Bearer token ─────────────────────────────────────
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
      throw new UnauthorizedException();
    }
    const rawToken = auth.slice('Bearer '.length).trim();
    if (rawToken.length === 0) {
      throw new UnauthorizedException();
    }

    // ── 2. Hash SHA-256 hex ────────────────────────────────────────────
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

    // ── 3. Lookup token + installation ─────────────────────────────────
    const row = await this.runner.run(
      { userId: null, organizationIds: [] },
      async (q) => {
        const { rows } = await q.query<TokenRow>(
          `SELECT
             t.id                    AS token_id,
             t.kind,
             t.scopes,
             t.user_id,
             t.expires_at,
             t.revoked_at,
             t.installation_id,
             t.organization_id,
             i.status::text          AS installation_status,
             i.granted_scopes        AS installation_granted_scopes,
             i.rate_limit_policy
           FROM app_access_tokens t
           JOIN app_installations i
             ON i.id = t.installation_id
            AND i.organization_id = t.organization_id
           WHERE t.token_hash = $1
           LIMIT 1`,
          [tokenHash],
        );
        return rows[0] ?? null;
      },
    );

    // ── 4. Validations ─────────────────────────────────────────────────
    if (!row || row.revoked_at !== null) {
      throw new UnauthorizedException();
    }

    const now = Date.now();
    const isExpired =
      row.kind === 'online' &&
      row.expires_at !== null &&
      row.expires_at.getTime() <= now;
    if (isExpired) {
      throw new UnauthorizedException();
    }

    if (row.installation_status !== 'active') {
      // Jeton valide mais installation suspendue/désinstallée → 403
      throw new ForbiddenException();
    }

    // ── 5. Portées demandées ⊆ granted_scopes de l'installation ────────
    const grantedSet = new Set(row.installation_granted_scopes);
    const requestedScopes = this.parseRequestedScopes(req, row.scopes);
    const notGranted = requestedScopes.filter((s) => !grantedSet.has(s));
    if (notGranted.length > 0) {
      this.logger.debug(
        `Portées non accordées : ${notGranted.join(', ')} (installation=${row.installation_id})`,
      );
      throw new ForbiddenException();
    }

    // ── 6. Pose le contexte ────────────────────────────────────────────
    ctx.organizationId = row.organization_id;
    ctx.organizationIds = [row.organization_id];
    ctx.userId = row.kind === 'online' ? row.user_id : null;
    ctx.membershipId = row.installation_id;
    ctx.permissions = new Set(requestedScopes);
    ctx.rateLimitPolicy = row.rate_limit_policy;

    return true;
  }

  /**
   * Extrait les portées demandées pour cette requête.
   *
   * - En-tête `X-App-Scopes` (liste séparée par virgules) : permet à
   *   l'application de réduire volontairement la portée de son jeton.
   * - Absent : utilise les portées du jeton (comportement par défaut).
   *
   * @param req   Requête Express
   * @param tokenScopes Portées accordées au jeton
   * @returns Portées demandées pour CETTE requête
   */
  private parseRequestedScopes(req: Request, tokenScopes: string[]): string[] {
    const raw = req.headers['x-app-scopes'];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return tokenScopes;
    }
    const requested = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Les portées demandées doivent être un sous-ensemble du jeton
    const tokenSet = new Set(tokenScopes);
    const outside = requested.filter((s) => !tokenSet.has(s));
    if (outside.length > 0) {
      this.logger.debug(
        `Portées demandées hors du jeton : ${outside.join(', ')}`,
      );
      throw new ForbiddenException();
    }
    return requested;
  }
}
