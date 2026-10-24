/**
 * Rôle : Expose `/metrics` au format Prometheus `text/plain; version=0.0.4`.
 *
 * Métriques exposées :
 *   - `guc_pg_pool_total`, `_idle`, `_waiting` : état du pool pg.
 *   - `guc_redis_up` : 1 si PING répond, 0 sinon.
 *   - `guc_outbox_pending` : nombre d'événements outbox non publiés.
 *   - `guc_webhook_failed` : livraisons de webhook en échec/pending.
 *   - `guc_audit_events_total` : taille approximative de la table d'audit.
 *   - `guc_http_requests_total{method,status}` : compteur depuis le boot
 *     (alimenté par `LoggingInterceptor` via `MetricsService`).
 *   - `guc_http_request_duration_ms_sum` / `_count` : durée cumulée.
 *
 * Dépend de :
 *   - apps/api/src/database/pool.ts
 *   - apps/api/src/database/tenant-context.ts (queries DB)
 *   - apps/api/src/common/redis/redis.service.ts
 *   - apps/api/src/common/metrics/metrics.service.ts
 *   - apps/api/src/config/configuration.ts (`METRICS_TOKEN`)
 *   - apps/api/src/common/decorators/public.decorator.ts
 *
 * À respecter :
 *   - `@Public()` : pas de cookie/Bearer utilisateur.
 *   - **Authentification séparée en prod** : header
 *     `Authorization: Bearer <METRICS_TOKEN>`. Si `METRICS_TOKEN` absent
 *     de l'env, `/metrics` est **désactivé** (404-like : 403 sans token).
 *   - Format strict Prometheus : `# HELP`, `# TYPE`, puis lignes
 *     `metric_name{labels} value`. Pas de virgule dans les labels.
 *   - Les routes `/metrics` et `/health/*` sont exclues de la collecte HTTP
 *     (via `MetricsService.excludePath`).
 *   - Les queries DB sont en lecture seule, sans transaction RLS (données
 *     agrégées, non sensibles). Timeout implicite du pool = 5 s.
 */

import {
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Logger,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';

import type { AppConfiguration } from '../../config/configuration';
import { TenantContextRunner } from '../../database/tenant-context';
import { Pool } from '../../database/pool';
import { Public } from '../decorators/public.decorator';
import { MetricsService } from './metrics.service';
import { RedisService } from '../redis/redis.service';

@ApiExcludeController()
@Public()
@Controller('metrics')
export class MetricsController {
  private readonly logger = new Logger(MetricsController.name);
  private readonly metricsToken: string | undefined;

  constructor(
    private readonly pool: Pool,
    private readonly runner: TenantContextRunner,
    private readonly redis: RedisService,
    private readonly metrics: MetricsService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.metricsToken = config.get('observability.metricsToken', {
      infer: true,
    });
  }

  /**
   * Retourne le payload Prometheus.
   *
   * Sans `METRICS_TOKEN` configuré, `/metrics` est **désactivé** (403
   * constant, jamais d'exposition accidentelle en prod).
   */
  @Get()
  async scrape(
    @Headers('authorization') auth: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<string> {
    // ── Auth bearer (prod) ─────────────────────────────────────────────
    if (!this.metricsToken) {
      // Aucun token configuré → endpoint désactivé.
      throw new ForbiddenException('Metrics désactivé (METRICS_TOKEN absent).');
    }
    if (auth !== `Bearer ${this.metricsToken}`) {
      throw new ForbiddenException('Bearer token invalide.');
    }

    res.type('text/plain; version=0.0.4; charset=utf-8');

    const lines: string[] = [];

    // ── Pool pg ────────────────────────────────────────────────────────
    lines.push(
      '# HELP guc_pg_pool_total Nombre total de clients dans le pool.',
      '# TYPE guc_pg_pool_total gauge',
      `guc_pg_pool_total ${this.pool.totalCount}`,
      '# HELP guc_pg_pool_idle Nombre de clients inactifs.',
      '# TYPE guc_pg_pool_idle gauge',
      `guc_pg_pool_idle ${this.pool.idleCount}`,
      '# HELP guc_pg_pool_waiting Nombre de requêtes en attente de client.',
      '# TYPE guc_pg_pool_waiting gauge',
      `guc_pg_pool_waiting ${this.pool.waitingCount}`,
    );

    // ── Redis ──────────────────────────────────────────────────────────
    const redisOk = await this.redis.ping();
    lines.push(
      '# HELP guc_redis_up 1 si Redis répond à PING, 0 sinon.',
      '# TYPE guc_redis_up gauge',
      `guc_redis_up ${redisOk ? 1 : 0}`,
    );

    // ── DB : outbox + webhooks + audit ─────────────────────────────────
    try {
      const db = await this.collectDbMetrics();
      lines.push(
        '# HELP guc_outbox_pending Événements outbox non publiés.',
        '# TYPE guc_outbox_pending gauge',
        `guc_outbox_pending ${db.outboxPending}`,
        '# HELP guc_webhook_failed Livraisons de webhook en échec ou pending.',
        '# TYPE guc_webhook_failed gauge',
        `guc_webhook_failed ${db.webhookFailed}`,
        '# HELP guc_audit_events_total Nombre d’événements d’audit (approx.).',
        '# TYPE guc_audit_events_total gauge',
        `guc_audit_events_total ${db.auditEvents}`,
      );
    } catch (err) {
      this.logger.warn(
        `Métriques DB indisponibles : ${(err as Error).message}`,
      );
    }

    // ── HTTP (in-memory, alimenté par LoggingInterceptor) ──────────────
    const http = this.metrics.snapshot();
    if (http.length > 0) {
      lines.push(
        '# HELP guc_http_requests_total Nombre total de requêtes HTTP.',
        '# TYPE guc_http_requests_total counter',
      );
      for (const m of http) {
        lines.push(
          `guc_http_requests_total{method="${m.method}",status="${m.status}"} ${m.count}`,
        );
      }

      lines.push(
        '# HELP guc_http_request_duration_ms_sum Durée cumulée en ms.',
        '# TYPE guc_http_request_duration_ms_sum counter',
        '# HELP guc_http_request_duration_ms_count Nombre de requêtes mesurées.',
        '# TYPE guc_http_request_duration_ms_count counter',
      );
      for (const m of http) {
        lines.push(
          `guc_http_request_duration_ms_sum{method="${m.method}",status="${m.status}"} ${m.durationSumMs}`,
          `guc_http_request_duration_ms_count{method="${m.method}",status="${m.status}"} ${m.count}`,
        );
      }
    }

    return lines.join('\n') + '\n';
  }

  /**
   * Collecte les 3 métriques DB en une seule transaction.
   *
   * Contexte `{ userId: null, organizationIds: [] }` → les politiques RLS
   * sur `audit_events` doivent être permissives pour les comptes anonymes
   * sur cette vue agrégée, ou `guc_api` doit avoir un GRANT de lecture
   * sur cette table pour les métriques (à provisionner côté DB).
   */
  private async collectDbMetrics(): Promise<{
    outboxPending: number;
    webhookFailed: number;
    auditEvents: number;
  }> {
    return this.runner.run({ userId: null, organizationIds: [] }, async (q) => {
      const [outbox, webhooks, audit] = await Promise.all([
        q.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n
               FROM outbox_events
              WHERE published_at IS NULL`,
        ),
        q.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n
               FROM webhook_deliveries
              WHERE status IN ('pending','failed')`,
        ),
        q.query<{ n: string }>(`SELECT COUNT(*)::text AS n FROM audit_events`),
      ]);
      return {
        outboxPending: Number(outbox.rows[0]?.n ?? 0),
        webhookFailed: Number(webhooks.rows[0]?.n ?? 0),
        auditEvents: Number(audit.rows[0]?.n ?? 0),
      };
    });
  }
}
