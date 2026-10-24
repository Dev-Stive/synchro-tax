/**
 * Rôle : Compteur HTTP en mémoire, alimenté par `LoggingInterceptor` et
 * lu par `MetricsController`. Pas de dépendance externe (pas de
 * `prom-client`) : structure minimale qui suffit pour un déploiement
 * mono-instance.
 *
 * Dépend de : rien.
 *
 * À respecter :
 *   - Borné en cardinalité : la clé est `{method, status}` — pas de
 *     path en label (explosion mémoire sinon).
 *   - Thread-safe en Node.js (mono-thread) : pas de lock nécessaire.
 *   - `snapshot()` retourne une copie : le consommateur ne peut pas
 *     muter l'état interne.
 *   - En production multi-instance, remplacer par `prom-client` +
 *     `prom-client` push gateway (à provisionner).
 */

import { Injectable } from '@nestjs/common';

/** Clé d'agrégation `method:status`. */
type BucketKey = `${string}:${number}`;

interface Bucket {
  method: string;
  status: number;
  count: number;
  durationSumMs: number;
}

export interface MetricsSnapshot {
  method: string;
  status: number;
  count: number;
  durationSumMs: number;
}

@Injectable()
export class MetricsService {
  private readonly buckets = new Map<BucketKey, Bucket>();

  /**
   * Enregistre une requête HTTP terminée.
   *
   * @param method     Méthode HTTP (`GET`, `POST`, …)
   * @param status     Code HTTP de la réponse
   * @param durationMs Durée de la requête en ms
   */
  record(method: string, status: number, durationMs: number): void {
    const key: BucketKey = `${method}:${status}`;
    const existing = this.buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.durationSumMs += durationMs;
    } else {
      this.buckets.set(key, {
        method,
        status,
        count: 1,
        durationSumMs: durationMs,
      });
    }
  }

  /**
   * Retourne une copie triée (déterministe) de l'état courant.
   */
  snapshot(): MetricsSnapshot[] {
    return [...this.buckets.values()]
      .sort((a, b) =>
        a.method === b.method
          ? a.status - b.status
          : a.method.localeCompare(b.method),
      )
      .map((b) => ({ ...b }));
  }
}
