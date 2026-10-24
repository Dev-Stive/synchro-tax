/**
 * Rôle : Token d'injection et type du client Redis partagé (`ioredis`).
 * Ce fichier ne contient AUCUNE logique : uniquement des constantes
 * stables et un type exportable.
 *
 * Dépend de : `ioredis`
 *
 * À respecter :
 *   - Un seul token `REDIS_CLIENT` pour le singleton `ioredis`.
 *   - Le même client sert à `RedisService` (health check) et à BullMQ
 *     (`connection` des workers).
 *   - Ne JAMAIS créer un second `new Redis()` ailleurs dans l'API.
 */

import type { Redis } from 'ioredis';

/**
 * Token d'injection Nest du client Redis singleton.
 *
 * @example
 * ```ts
 * constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}
 * ```
 */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

/** Alias de type pour le client Redis. */
export type GucRedisClient = Redis;
