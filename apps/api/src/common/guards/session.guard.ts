/**
 * Rôle : Lit le cookie httpOnly `guc_session`, vérifie que la session existe
 * en base et n'est ni révoquée ni expirée, charge l'utilisateur, et met à
 * jour `last_seen_at` (throttle 5 min, best-effort).
 *
 * Dépend de :
 *   - apps/api/src/database/tenant-context.ts (TenantContextRunner)
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *   - apps/api/src/config/configuration.ts (session.cookieName)
 *
 * Ressources DB touchées : user_sessions, users
 *
 * À respecter :
 *   - Cookie lu via `req.cookies[config.session.cookieName]` (cookie-parser
 *     monté dans main.ts).
 *   - Le token est stocké en base sous forme d'empreinte SHA-256 hex
 *     (`user_sessions.token_hash`). On hashe le token reçu avant la lookup.
 *   - Session révoquée (`revoked_at IS NOT NULL`) → 401.
 *   - Session expirée → 401, sauf dans la fenêtre de grâce de 7 jours
 *     explicitement autorisée sur l'endpoint de refresh.
 *   - Utilisateur non `active` → 401 (verrouillé, désactivé, anonymisé,
 *     ou en attente de vérification).
 *   - `last_seen_at` mis à jour UNIQUEMENT si > 5 min depuis la valeur
 *     courante (throttle), et l'échec de la mise à jour est silencieux
 *     (best-effort) : ne doit jamais bloquer l'authentification.
 *   - Pose `request.context.userId`, `sessionId` et `user` dans le contexte
 *     (initialisé via `getOrInitContext`, partagé avec les autres guards).
 *   - Refus → `UnauthorizedException` SANS message : le filtre global
 *     traduit via `errors.unauthorized.title/detail` (RFC 9457).
 *
 * ⚠️ Hypothèse RLS : la policy `user_sessions` doit autoriser un SELECT
 * filtré par `token_hash` AVANT que `app.user_id` ne soit posé (l'utilisateur
 * n'est pas encore connu). C'est le pattern standard — un attaquant ne peut
 * pas deviner le hash SHA-256 d'un token valide.
 *
 * Migrations d'origine : 0002_identity
 */

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { AppConfiguration } from '../../config/configuration';
import { TenantContextRunner } from '../../database/tenant-context';
import {
  ALLOW_EXPIRED_SESSION_REFRESH_KEY,
  SESSION_REFRESH_GRACE_SECONDS,
} from '../../auth/session-policy';
import {
  getOrInitContext,
  type AuthenticatedUser,
} from '../decorators/current-context.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SessionTokenService } from '../../auth/session-token.service';

/**
 * Durée minimale entre deux mises à jour de `last_seen_at` (throttle).
 * Évite un UPDATE par requête HTTP, ce qui saturerait la base.
 */
const LAST_SEEN_THROTTLE_INTERVAL = '5 minutes';

/**
 * Ligne de session enrichie de l'utilisateur, telle que retournée par la
 * jointure `user_sessions JOIN users`.
 *
 * ⚠️ Ne contient jamais `token_hash`, `password_hash`, ni aucun secret
 *    MFA — le SELECT explicite ci-dessous garantit l'absence de fuite.
 */
interface SessionWithUserRow {
  /** `user_sessions.id` — UUID de la session courante. */
  session_id: string;

  /** `user_sessions.expires_at` — expiration absolue. */
  expires_at: Date;

  /** `user_sessions.revoked_at` — non-null si révoquée (logout, admin, reset). */
  revoked_at: Date | null;

  /**
   * `user_sessions.organization_id` — organisation d'origine de
   * la session (login via `<slug>.guc.cm`). `null` pour un login
   * générique. **Purement informatif**, ne confère aucun droit.
   */
  organization_id: string | null;

  /** `users.id` — UUID de l'utilisateur authentifié. */
  user_id: string;

  /** `users.full_name` — nom complet affiché. */
  full_name: string;

  /** `users.email` — courriel normalisé, ou `null`. */
  email: string | null;

  /** `users.phone_e164` — téléphone E.164, ou `null`. */
  phone_e164: string | null;

  /** `users.locale` — 'fr' | 'en' (contrainte DB `users_locale_check`). */
  locale: string;

  /**
   * `users.status` — statut du compte (`user_status` ENUM). Le guard
   * n'accepte que `'active'` ; tous les autres (`pending_verification`,
   * `locked`, `disabled`, `anonymized`) sont rejetés en 401.
   */
  status: string;

  /**
   * `users.avatar_url` — URL HTTPS de l'avatar, ou `null`. Chargé à
   * chaque requête (pas dans le cookie) pour refléter les modifications
   * sans nécessiter de re-login.
   */
  avatar_url: string | null;
}

@Injectable()
export class SessionGuard implements CanActivate {
  private readonly logger = new Logger(SessionGuard.name);
  private readonly cookieName: string;

  constructor(
    private readonly runner: TenantContextRunner,
    config: ConfigService<AppConfiguration, true>,
    private readonly reflector: Reflector,
    private readonly sessionToken: SessionTokenService, // ← NOUVEAU
  ) {
    this.cookieName = config.get('session.cookieName', { infer: true });
  }

  /**
   * Vérifie la session courante et enrichit `request.context`.
   *
   * @param context Contexte d'exécution Nest
   * @returns `true` si la session est valide
   * @throws UnauthorizedException si cookie absent, session invalide,
   *         révoquée, expirée, ou utilisateur non actif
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

    const req = context.switchToHttp().getRequest<Request>();
    const ctx = getOrInitContext(req);

    // ── 1. Cookie présent ? ────────────────────────────────────────────
    const cookies = (req as Request & { cookies?: Record<string, string> })
      .cookies;
    const rawToken = cookies?.[this.cookieName];

    // ── 2. Hash SHA-256 hex (64 chars, comme documents.sha256) ─────────
    if (!this.sessionToken.verifyFormat(rawToken)) {
      throw new (await this.unauthorizedClass())();
    }

    // ── 3. Hash SHA-256 hex — même fonction que generate().tokenHash ──
    const tokenHash = this.sessionToken.hash(rawToken);

    // ── 4. Lookup session + user (transaction RLS) ────────────────────
    const row = await this.runner.run(
      { userId: null, organizationIds: [] },
      async (q) => {
        const { rows } = await q.query<SessionWithUserRow>(
          `SELECT
            s.id                       AS session_id,
            s.expires_at,
            s.revoked_at,
            s.organization_id,
            u.id                       AS user_id,
            u.full_name,
            u.email,
            u.phone_e164,
            u.locale,
            u.status::text             AS status,
            u.avatar_url
          FROM user_sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = $1
          LIMIT 1`,
          [tokenHash],
        );
        return rows[0] ?? null;
      },
    );

    // ── 5. Validations ─────────────────────────────────────────────────
    const now = Date.now();
    const allowExpiredRefresh = this.reflector.getAllAndOverride<boolean>(
      ALLOW_EXPIRED_SESSION_REFRESH_KEY,
      [context.getHandler(), context.getClass()],
    );
    const expirationGraceMs = allowExpiredRefresh
      ? SESSION_REFRESH_GRACE_SECONDS * 1000
      : 0;
    const valid =
      row !== null &&
      row.revoked_at === null &&
      row.expires_at.getTime() > now - expirationGraceMs &&
      row.status === 'active';

    if (!valid || row === null) {
      // Pas de détail dans le refus (évite l'énumération de comptes).
      this.logger.debug(
        `Refus session : ${!row ? 'inconnue' : row.revoked_at ? 'révoquée' : row.status !== 'active' ? `status=${row.status}` : 'expirée'}`,
      );
      throw new (await this.unauthorizedClass())();
    }

    // ── 6. Throttle last_seen_at (best-effort, hors chemin critique) ───
    void this.touchLastSeen(row.session_id);

    // ── 7. Pose le contexte partagé ────────────────────────────────────
    ctx.userId = row.user_id;
    ctx.sessionId = row.session_id;
    ctx.user = this.toAuthenticatedUser(row);
    ctx.organizationId = row.organization_id;

    return true;
  }

  /**
   * Met à jour `last_seen_at` si > 5 min depuis la dernière valeur.
   *
   * Une seule requête SQL conditionnelle (pas de SELECT préalable).
   * Best-effort : l'échec est logué en debug mais ne remonte pas — la
   * requête en cours d'authentification doit aboutir même si cette
   * mise à jour échoue.
   *
   * @param sessionId `user_sessions.id` de la session courante
   */
  private async touchLastSeen(sessionId: string): Promise<void> {
    try {
      await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          await q.query(
            `UPDATE user_sessions
                SET last_seen_at = now()
              WHERE id = $1
                AND revoked_at IS NULL
                AND last_seen_at < now() - interval '${LAST_SEEN_THROTTLE_INTERVAL}'`,
            [sessionId],
          );
        },
      );
    } catch (err) {
      this.logger.debug(
        `Touch last_seen_at ignoré (session=${sessionId}) : ${(err as Error).message}`,
      );
    }
  }

  /**
   * Mappe la ligne DB vers `AuthenticatedUser` (champs non sensibles).
   *
   * ⚠️ Ne jamais inclure `password_hash`, `email_verified_at`,
   *    `phone_verified_at`, ni aucun secret MFA : le contexte est
   *    partagé avec les controllers et les use-cases, et journalisé en
   *    debug dans certains interceptors.
   *
   * ⚠️ `status` est forcé à `'active'` : la validation en amont
   *    (`row.status === 'active'`) garantit qu'on n'arrive jamais ici
   *    avec un autre statut. Le type `AuthenticatedUser['status']`
   *    accepte aussi `'locked'` / `'disabled'` pour les futurs guards
   *    (ex. routes accessibles aux comptes verrouillés), mais le
   *    `SessionGuard` ne les laisse pas passer.
   *
   * Le champ `avatarUrl` est chargé à chaque requête depuis
   * `users.avatar_url` — pas depuis le cookie. Un changement d'avatar
   * est donc immédiatement visible sans re-login.
   */
  private toAuthenticatedUser(row: SessionWithUserRow): AuthenticatedUser {
    return {
      id: row.user_id,
      email: row.email,
      phoneE164: row.phone_e164,
      fullName: row.full_name,
      locale: row.locale,
      status: 'active' as AuthenticatedUser['status'],
      avatarUrl: row.avatar_url,
    };
  }

  /**
   * Import paresseux de `UnauthorizedException` (évite un import circulaire
   * si Nest restructure le module `@nestjs/common`).
   *
   * @internal
   */
  private async unauthorizedClass(): Promise<
    new () => InstanceType<typeof UnauthorizedException>
  > {
    return UnauthorizedException as never;
  }
}
