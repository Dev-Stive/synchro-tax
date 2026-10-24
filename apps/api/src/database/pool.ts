/**
 * Rôle : Pool pg vers Supabase (port 6543, transaction pooler).
 * Statement cache désactivé (pooler en mode transaction). max=20,
 * idleTimeoutMillis=30000, connectionTimeoutMillis=5000.
 *
 * Dépend de : apps/api/src/config/env.ts
 *
 * À respecter :
 *   - Une seule instance pool partagée (singleton).
 *   - Fermer proprement sur SIGTERM via app.enableShutdownHooks().
 *   - Jamais de pg.connect() hors TenantContextRunner.
 */

import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool as PgPool, PoolConfig } from 'pg';
import { env } from '../config/env';

/**
 * Pool PostgreSQL singleton.
 *
 * ⚠️ En mode transaction pooler (Supabase port 6543) :
 *   - Les prepared statements nommés ne sont pas conservés entre transactions.
 *   - Le `statement_timeout` est posé en `SET LOCAL` par transaction
 *     (voir `tenant-context.ts`) ET en config du pool par sécurité.
 *   - On limite `max` à 20 connexions pour ne pas saturer le pooler.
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
      // Posé en startup sur la session Postgres — combiné au SET LOCAL
      // posé par transaction dans tenant-context.ts pour défense en profondeur.
      statement_timeout: 5_000,
      application_name: 'guc-api',
      allowExitOnIdle: false,
    };

    super(config);

    // Log des erreurs de connexion sans exposer la chaîne de connexion.
    this.on('error', (err) => {
      this.logger.error(`Pool error: ${err.message}`, err.stack);
    });

    // Log des nouvelles connexions (utile pour diagnostiquer une fuite).
    this.on('connect', () => {
      this.logger.debug('Pool: nouvelle connexion établie');
    });

    this.logger.log(
      `Pool initialisé (max=${config.max}, timeout=${config.connectionTimeoutMillis}ms)`,
    );
  }

  /**
   * Ferme le pool proprement à l'arrêt du module.
   * Appelé par Nest via `app.enableShutdownHooks()` sur SIGTERM/SIGINT.
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('Fermeture du pool pg...');
    await this.end();
    this.logger.log('Pool pg fermé');
  }
}
