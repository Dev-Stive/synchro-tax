/**
 * Rôle : Implémente un token-bucket atomique dans Redis (Lua). Utilisé
 * par `RateLimitInterceptor` pour appliquer les politiques de
 * `api_rate_limit_policies` aux applications tierces.
 *
 * Dépend de :
 *   - apps/api/src/common/redis/redis.service.ts (client Redis)
 *
 * À respecter :
 *   - L'algorithme (refill + décompte) est **atomique** : un seul script
 *     Lua, pas de lecture puis écriture séparées (pas de race avec
 *     plusieurs instances API).
 *   - La clé Redis = `rate:install:{installation_id}:policy:{code}` —
 *     un bucket isolé par (installation, policy).
 *   - TTL = `capacity / leak_rate + 60 s` : au-delà, l'état est jetable
 *     (le bucket est plein de toute façon).
 *   - Retour typé explicite (`{ allowed, remaining, retry_after_ms }`),
 *     pas de throw : l'intercepteur décide du HTTP.
 *   - `capacity` et `leak_rate` sont validés positifs (pré-vérification
 *     côté service pour éviter un Lua divisant par zéro).
 */

import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';

/** Résultat d'une demande de token. */
export interface TokenBucketResult {
  /** `true` si un token a été consommé (requête autorisée). */
  allowed: boolean;
  /** Tokens restants après l'opération (utile pour `X-RateLimit-Remaining`). */
  remaining: number;
  /** Si `allowed=false`, délai en ms avant le prochain token. */
  retry_after_ms: number;
}

/** Paramètres d'une politique de rate-limit. */
export interface TokenBucketPolicy {
  /** Capacité maximale du seau (burst). */
  capacity: number;
  /** Tokens restitués par seconde (soutenu). */
  leak_rate_per_second: number;
}

/**
 * Script Lua atomique : lit l'état, refill, consomme un token si possible,
 * réécrit, et pose un TTL.
 *
 * Évite la race entre deux instances API qui liraient la même valeur
 * `tokens` et écriraient en même temps (INCR + EXPIRE séparés ne sont
 * pas atomiques pour un token bucket avec refill continu).
 */
const LUA_TOKEN_BUCKET = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local leak_rate = tonumber(ARGV[2])
local now = tonumber(ARGV[3])

local state = redis.call('HMGET', key, 'tokens', 'last_update')
local tokens = tonumber(state[1]) or capacity
local last_update = tonumber(state[2]) or now

local elapsed = math.max(0, now - last_update)
tokens = math.min(capacity, tokens + elapsed * leak_rate)

local allowed = 0
local retry_after = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
else
  retry_after = math.ceil((1 - tokens) / leak_rate * 1000)
end

redis.call('HMSET', key, 'tokens', tokens, 'last_update', now)
redis.call('EXPIRE', key, math.ceil(capacity / leak_rate) + 60)

return { allowed, math.floor(tokens), retry_after }
` as const;

@Injectable()
export class TokenBucketService {
  private readonly logger = new Logger(TokenBucketService.name);

  constructor(private readonly redis: RedisService) {}

  /**
   * Tente de consommer 1 token du bucket identifié par `key`.
   *
   * @param key      Clé unique du bucket (`rate:install:...:policy:...`)
   * @param policy   Paramètres de la politique
   * @returns Résultat `{ allowed, remaining, retry_after_ms }`
   */
  async consume(
    key: string,
    policy: TokenBucketPolicy,
  ): Promise<TokenBucketResult> {
    // Garde-fou : une politique mal configurée ne doit pas casser le Lua.
    if (
      !Number.isFinite(policy.capacity) ||
      policy.capacity <= 0 ||
      !Number.isFinite(policy.leak_rate_per_second) ||
      policy.leak_rate_per_second <= 0
    ) {
      this.logger.error(
        `Politique invalide pour key=${key} (capacity=${policy.capacity}, rate=${policy.leak_rate_per_second}) — bucket ignoré`,
      );
      return { allowed: true, remaining: 0, retry_after_ms: 0 };
    }

    const nowSeconds = Date.now() / 1000;
    const client = this.redis.getClient();

    const raw = (await client.eval(
      LUA_TOKEN_BUCKET,
      1,
      key,
      policy.capacity,
      policy.leak_rate_per_second,
      nowSeconds,
    )) as [number, number, number];

    return {
      allowed: raw[0] === 1,
      remaining: raw[1],
      retry_after_ms: raw[2],
    };
  }
}
