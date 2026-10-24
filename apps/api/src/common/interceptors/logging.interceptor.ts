/**
 * Rôle : Logs structurés par requête : `method`, `path`, `status`,
 * `duration_ms`, `user_id` (si authentifié), `correlation_id`. Jamais de
 * body, jamais de header d'auth.
 *
 * Dépend de :
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *   - apps/api/src/config/configuration.ts (`observability.logLevel`,
 *     `observability.nodeEnv`)
 *
 * À respecter :
 *   - Redaction automatique : `password`, `token`, `secret`, `authorization`,
 *     `cookie` ne sont JAMAIS loggés (ni en body, ni en headers).
 *   - Niveau `info` en prod, `debug` en dev (`observability.logLevel`).
 *   - Utilise `Logger` Nest (backed par pino via `nestjs-pino` si configuré).
 *   - 4xx loggés en `warn`, 5xx en `error`, 2xx/3xx en `log`/`debug`.
 *   - Aucun appel DB.
 *   - Pas de log si la requête est `OPTIONS` (CORS preflight).
 */

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { catchError, tap, throwError, type Observable } from 'rxjs';
import type { Request, Response } from 'express';

import type { AppConfiguration } from '../../config/configuration';
import { getOrInitContext } from '../decorators/current-context.decorator';
import { MetricsService } from '../metrics/metrics.service';

/** Champs de log (redaction implicite par absence de body/headers). */
interface RequestLogFields {
  method: string;
  path: string;
  status: number;
  duration_ms: number;
  user_id: string | null;
  correlation_id: string;
  msg?: string;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');
  private readonly verbose: boolean;

  constructor(
    config: ConfigService<AppConfiguration, true>,
    private readonly metrics: MetricsService,
  ) {
    const level = config.get('observability.logLevel', { infer: true });
    // debug ou trace → mode verbeux (dev), sinon mode concis (prod).
    this.verbose = level === 'debug';
  }

  /**
   * Log une ligne par requête, à la fin de son exécution (succès ou erreur).
   *
   * @param context Contexte d'exécution Nest
   * @param next    Chaîne d'exécution
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    // Skip CORS preflight (bruit inutile).
    if (req.method === 'OPTIONS') {
      return next.handle();
    }

    const ctx = getOrInitContext(req);
    const startedAt = Date.now();
    const basePath = req.route?.path ?? req.path;

    const emit = (status: number, error?: unknown): void => {
      const duration = Date.now() - startedAt;

      const fields: RequestLogFields = {
        method: req.method,
        path: basePath,
        status,
        duration_ms: duration,
        user_id: ctx.userId,
        correlation_id: ctx.correlationId,
      };

      // En dev uniquement : ajouter le nom de la classe d'erreur (jamais le message).
      if (this.verbose && error instanceof Error) {
        (fields as RequestLogFields & { error_name?: string }).error_name =
          error.name;
      }

      this.metrics.record(req.method, status, duration);

      if (status >= 500) {
        this.logger.error({
          ...fields,
          msg: 'request failed',
          // Le message de l'erreur n'est PAS loggé ici : le filtre le fait.
          // On évite de dupliquer la stack en double.
        });
      } else if (status >= 400) {
        this.logger.warn({ ...fields, msg: 'request rejected' });
      } else if (this.verbose) {
        this.logger.debug({ ...fields, msg: 'request completed' });
      } else {
        this.logger.log({ ...fields, msg: 'request completed' });
      }
    };

    return next.handle().pipe(
      tap(() => emit(res.statusCode)),
      catchError((err: unknown) => {
        const status =
          typeof err === 'object' &&
          err !== null &&
          'getStatus' in err &&
          typeof (err as { getStatus: () => number }).getStatus === 'function'
            ? (err as { getStatus: () => number }).getStatus()
            : 500;
        emit(status, err);
        return throwError(() => err);
      }),
    );
  }
}
