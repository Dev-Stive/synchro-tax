/**
 * Rôle : Cas d'usage `rate-limit` — point d'entrée programmatique pour
 * interroger ou consommer un token du bucket d'une installation.
 *
 * Dépend de :
 *   - apps/api/src/common/rate-limit/token-bucket.service.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * ⚠️ **Non utilisé au runtime HTTP** : l'application des rate-limits aux
 * requêtes `/v1/app/*` passe par `RateLimitInterceptor` (dans CommonModule).
 * Ce use-case existe pour :
 *   - les tests d'intégration,
 *   - les CLI/scripts (ex. pré-check avant un batch),
 *   - les webhooks internes.
 *
 * À respecter :
 *   - Ne PAS consommer un token depuis un use-case métier : cela rendrait
 *     l'application du rate-limit invisible côté HTTP.
 *
 * À respecter :
 *   - Idempotence si l'action peut être rejouée (création, transmission).
 *   - Ne jamais faire confiance à l'input client pour un identifiant.
 *   - Toute transition de statut valide state_transitions en base.
 *
 */

import { Injectable } from '@nestjs/common';
import { TenantContextRunner } from '../../../database/tenant-context';
import { TokenBucketService } from '../../../common/rate-limit/token-bucket.service';

export interface RateLimitInput {
  /** UUID de l'installation (`app_installations.id`). */
  installationId: string;
  /** Code de la politique (`api_rate_limit_policies.code`). */
  policyCode: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retry_after_ms: number;
}

/** Cas d'usage `rate-limit` — transaction unique, audit. */
@Injectable()
export class RateLimitUseCase {
  constructor(
    private readonly runner: TenantContextRunner,
    private readonly tokenBucket: TokenBucketService,
  ) {}

  /**
   * Consomme 1 token pour `(installationId, policyCode)`.
   */
  async execute(input: RateLimitInput): Promise<RateLimitResult> {
    const policy = await this.runner.run(
      { userId: null, organizationIds: [] },
      async (q) => {
        const { rows } = await q.query<{
          bucket_capacity: number;
          leak_rate_per_second: string;
        }>(
          `SELECT bucket_capacity, leak_rate_per_second::text
             FROM api_rate_limit_policies
            WHERE code = $1`,
          [input.policyCode],
        );
        return rows[0] ?? null;
      },
    );

    if (!policy) {
      // Policy introuvable : fail-open (cohérent avec l'intercepteur).
      return { allowed: true, remaining: 0, retry_after_ms: 0 };
    }

    const key = `rate:install:${input.installationId}:policy:${input.policyCode}`;
    return this.tokenBucket.consume(key, {
      capacity: Number(policy.bucket_capacity),
      leak_rate_per_second: Number(policy.leak_rate_per_second),
    });
  }
}
