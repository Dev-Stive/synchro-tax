/**
 * Rôle : Purge quotidienne des lignes expirées (sessions, tokens,
 * tentatives de login obsolètes). Tâche admin — pas de logique métier
 * (pas de use-case dédié : `TenantContextRunner` + SQL direct).
 *
 * ⚠️ **Pourquoi pas de use-case** — les purgers sont des DELETE
 *    idempotents sur des tables append-only (sessions, tokens). Un
 *    use-case serait un wrapper vide. Les crons métier (paiements,
 *    notifications) ONT un use-case parce qu'ils orchestrent plusieurs
 *    tables + audit.
 *
 * ⚠️ **Rétention** — 30 jours pour `user_sessions` (audit trail),
 *    0 jour pour `password_reset_tokens` (usage unique), 90 jours pour
 *    `login_attempts` (détection brute-force).
 */
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { TenantContextRunner } from '../database/tenant-context.js';

@Injectable()
export class ExpiryPurgerCron {
  private readonly logger = new Logger(ExpiryPurgerCron.name);

  constructor(private readonly runner: TenantContextRunner) {}

  @Cron('0 3 * * *', { name: 'expiry-purger', timeZone: 'UTC' })
  async run(): Promise<void> {
    const startedAt = Date.now();
    this.logger.log('Expiry purger démarré (cron @ 3h UTC)');

    try {
      const stats = await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          const sessions = await q.query(
            `DELETE FROM user_sessions
              WHERE expires_at < now() - INTERVAL '30 days'`,
          );
          const resetTokens = await q.query(
            `DELETE FROM password_reset_tokens
              WHERE expires_at < now() OR used_at IS NOT NULL AND used_at < now() - INTERVAL '7 days'`,
          );
          const verifyTokens = await q.query(
            `DELETE FROM email_verification_tokens
              WHERE expires_at < now()`,
          );
          const attempts = await q.query(
            `DELETE FROM login_attempts
              WHERE created_at < now() - INTERVAL '90 days'`,
          );
          return {
            sessions: sessions.rowCount ?? 0,
            resetTokens: resetTokens.rowCount ?? 0,
            verifyTokens: verifyTokens.rowCount ?? 0,
            attempts: attempts.rowCount ?? 0,
          };
        },
      );

      this.logger.log(
        `Expiry purger terminé en ${Date.now() - startedAt}ms — ` +
          `sessions=${stats.sessions}, resetTokens=${stats.resetTokens}, ` +
          `verifyTokens=${stats.verifyTokens}, attempts=${stats.attempts}`,
      );
    } catch (err) {
      this.logger.error(
        `Expiry purger ÉCHOUÉ : ${(err as Error).message}`,
        (err as Error).stack,
      );
    }
  }
}
