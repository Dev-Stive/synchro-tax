/**
 * Rôle : Deux pools PostgreSQL singleton.
 *
 *   - `Pool`      : rôle `guc_api` (port 6543, transaction pooler). RLS
 *                   activée. C'est le pool PAR DÉFAUT pour 100 % des
 *                   requêtes API normales.
 *   - `AdminPool` : rôle `postgres` (port 5432, direct). RLS contournable
 *                   via `SET LOCAL row_security = off`. Réservé aux lookups
 *                   publics (invitations preview/accept) et aux workers.
 *                   JAMAIS utilisé pour une requête liée à la session
 *                   utilisateur.
 *
 * Dépend de :
 *   - `apps/api/src/config/env.ts` (`DATABASE_URL`, `DATABASE_URL_DIRECT`)
 *   - `apps/api/src/database/sanitize.ts` (`sanitizeDbMessage`) — **feuille**,
 *     cet import ne crée aucune dépendance circulaire avec `tenant-context.ts`.
 *
 * À respecter :
 *   - Deux instances distinctes, chacune `OnModuleDestroy` (fermeture propre
 *     sur SIGTERM/SIGINT via `app.enableShutdownHooks()`).
 *   - `AdminPool` : `max` volontairement bas (2) — les lookups bypass RLS
 *     sont rares ; un pool large masquerait une fuite.
 *   - Aucun appel direct à `pool.connect()` hors `TenantContextRunner`.
 *     `AdminPool.connect()` n'est légitime QUE dans `TenantContextRunner.runAsSystem`.
 *   - `statement_timeout` posé en config ET en `SET LOCAL` par transaction.
 *   - **Ne jamais exposer la chaîne de connexion dans un log d'erreur** —
 *     tous les messages `'error'` du pool passent par `sanitizeDbMessage`.
 *   - **Ne PAS importer `tenant-context.ts` ici** — cycle garanti
 *     (Pool → tenant-context → Pool) qui rend `Pool`/`AdminPool`
 *     `undefined` à l'injection Nest.
 *
 * Migrations d'origine : 0011_row_level_security, 0021_rls_supabase_hardening
 */

import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool as PgPool, type PoolConfig } from 'pg';
import { env } from '../config/env';
import { sanitizeDbMessage } from './sanitize';

// ══════════════════════════════════════════════════════════════════════════════
// POOL APPLICATIF (rôle guc_api, RLS activée)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Pool principal — rôle `guc_api`, transaction pooler (port 6543).
 *
 * Toutes les requêtes exécutées via `SqlRepository.query` / `queryOne` /
 * `execute` passent par ce pool. La RLS est **toujours** active : les
 * policies PostgreSQL filtrent par `app.user_id` / `app.organization_ids`.
 *
 * ⚠️ `max: 20` — le pooler Supabase (port 6543) sert plusieurs instances
 *    applicatives ; 20 connexions par instance × N instances doit rester
 *    sous le quota du pooler (typiquement 200).
 *
 * @example
 * ```ts
 * // Injecté par Nest — jamais `new Pool()`
 * @Injectable()
 * class FooService {
 *   constructor(private readonly runner: TenantContextRunner) {}
 * }
 * ```
 */
@Injectable()
export class Pool extends PgPool implements OnModuleDestroy {
  private readonly logger = new Logger(Pool.name);

  constructor() {
    const config: PoolConfig = {
      connectionString: env.DATABASE_URL,
      max: 20,
      min: 0,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 5_000,
      application_name: 'guc-api',
      allowExitOnIdle: false,
    };

    super(config);

    // ⚠️ Message sanitisé — sinon un `connectionString` présent dans
    //    `err.message` fuiterait le mot de passe DB dans les logs.
    this.on('error', (err) => {
      this.logger.error(
        `Pool error: ${sanitizeDbMessage(err.message)}`,
        sanitizeDbMessage(err.stack ?? ''),
      );
    });

    this.on('connect', () => {
      this.logger.debug('Pool: nouvelle connexion établie');
    });

    this.logger.log(
      `Pool initialisé (role=guc_api, max=${config.max}, timeout=${config.connectionTimeoutMillis}ms)`,
    );
  }

  /**
   * Ferme le pool proprement à l'arrêt du module.
   * Appelé par Nest via `app.enableShutdownHooks()` sur SIGTERM/SIGINT.
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('Fermeture du pool guc_api...');
    await this.end();
    this.logger.log('Pool guc_api fermé');
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// POOL ADMINISTRATEUR (rôle postgres, bypass RLS possible)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Pool administrateur — rôle `postgres`, connexion directe (port 5432).
 *
 * **Usage strictement limité** à `TenantContextRunner.runAsSystem` qui
 * exécute `SET LOCAL row_security = off` dans une transaction dédiée.
 * Réservé à :
 *
 *   - Lookup invitation par hash de jeton (endpoints publics
 *     `POST /v1/invitations/:token/accept`, `GET /v1/invitations/:token/preview`)
 *   - Lookup organisation pour affichage d'une invitation
 *   - Workers asynchrones (outbox, webhooks)
 *
 * ⚠️ **JAMAIS** pour une requête répondant à une session utilisateur — dans
 *    ce cas la RLS est la défense en profondeur contre les IDOR. Une seule
 *    utilisation abusive contourne la sécurité multi-tenant.
 *
 * ⚠️ `max: 2` — le bypass RLS doit être l'exception, pas la règle. Un pic
 *    d'activité sur cet endpoint est le signe d'une erreur de conception.
 *
 * ⚠️ **Ne PAS ajouter** `statement_timeout` élevé — l'endpoint public est
 *    sensible au DoS. `5s` suffit pour un lookup.
 */
@Injectable()
export class AdminPool extends PgPool implements OnModuleDestroy {
  private readonly logger = new Logger(AdminPool.name);

  constructor() {
    const config: PoolConfig = {
      connectionString: env.DATABASE_URL_DIRECT,
      max: 2,
      min: 0,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 30_000,
      statement_timeout: 5_000,
      application_name: 'guc-api-system',
      allowExitOnIdle: false,
    };

    super(config);

    this.on('error', (err) => {
      this.logger.error(
        `AdminPool error: ${sanitizeDbMessage(err.message)}`,
        sanitizeDbMessage(err.stack ?? ''),
      );
    });

    this.logger.log(
      `AdminPool initialisé (role=postgres, max=${config.max}, connectionTimeout=${config.connectionTimeoutMillis}ms, bypass RLS disponible)`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.logger.log('Fermeture de l’AdminPool...');
    await this.end();
    this.logger.log('AdminPool fermé');
  }
}
