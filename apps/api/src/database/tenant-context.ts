/**
 * Rôle : Porte d'accès aux tables RLS. `TenantContextRunner.run()` ouvre
 * une transaction, pose `app.user_id` + `app.organization_ids`, exécute la
 * closure, commit/rollback. `TenantContextRunner.runAsSystem()` ouvre une
 * transaction sur le pool **admin** avec `SET LOCAL row_security = off` —
 * réservé aux lookups publics.
 *
 * Dépend de : `apps/api/src/database/pool.ts` (`Pool`, `AdminPool`)
 *
 * Ressources DB touchées : toutes les tables soumises à RLS (via les
 * policies qui lisent `app.user_id` et `app.organization_ids`).
 *
 * À respecter :
 *   - Une transaction par opération de dépôt — pas de session longue.
 *   - `run()` utilise **uniquement** le pool `Pool` (rôle `guc_api`).
 *     Jamais le pool admin — la RLS doit rester active.
 *   - `runAsSystem()` utilise **uniquement** le pool `AdminPool` (rôle
 *     `postgres`). Jamais le pool applicatif — `SET LOCAL row_security = off`
 *     échoue sur `guc_api` (pas de `BYPASSRLS`).
 *   - `set_config(..., true)` = `LOCAL` à la transaction : pas de fuite
 *     entre transactions réutilisant la même connexion poolée.
 *   - `statement_timeout` posé en `SET LOCAL` — la config pool est une
 *     borne haute, la transaction impose la sienne.
 *   - Les policies doivent utiliser
 *     `NULLIF(current_setting('app.user_id', true), '')::uuid`
 *     pour gérer le cas anonyme (userId = null).
 *   - **Ne jamais logger `ctx.userId`** ni `ctx.organizationIds` au niveau
 *     `info` — niveau `debug` maximum.
 *
 * Migrations d'origine : 0011_row_level_security, 0021_rls_supabase_hardening
 */

import { Injectable } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { AdminPool, Pool } from './pool';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Contexte tenant posé sur chaque requête HTTP par les guards.
 *
 * - `userId` : `null` pour les opérations anonymes (login, register,
 *   preview/accept d'invitation, marketplace).
 * - `organizationIds` : liste des organisations accessibles au compte. La
 *   RLS applique `organization_id = ANY (app_organization_ids())` — c'est
 *   la clé du multi-tenant.
 */
export interface TenantContext {
  userId: string | null;
  organizationIds: string[];
}

/**
 * Client transactionnel fourni à la closure de `run()` / `runAsSystem()`.
 * `R` doit étendre `QueryResultRow` (contrainte `pg`).
 */
export interface TenantQuery {
  query: <R extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ) => Promise<{ rows: R[]; rowCount: number | null }>;
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Pose les variables de session RLS + les bornes de transaction sur la
 * connexion courante. Appelé par `run()`, pas par `runAsSystem()`
 * (le pool admin ne lit pas ces variables).
 *
 * @internal
 */
async function applyRlsContext(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  ctx: TenantContext,
): Promise<void> {
  await client.query("SET LOCAL statement_timeout = '5000'");
  await client.query("SET LOCAL idle_in_transaction_session_timeout = '10000'");
  await client.query(
    "SELECT set_config('app.user_id', $1, true), set_config('app.organization_ids', $2, true)",
    [ctx.userId ?? '', ctx.organizationIds],
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// RUNNER
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Exécuteur transactionnel injecté par Nest. Les dépôts l'utilisent via
 * `SqlRepository` (qui délègue ses helpers).
 */
@Injectable()
export class TenantContextRunner {
  constructor(
    private readonly pool: Pool,
    private readonly adminPool: AdminPool,
  ) {}

  // ──────────────────────────────────────────────────────────────────────
  // MODE APPLICATIF (RLS active)
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Exécute `fn` dans une transaction RLS-aware (rôle `guc_api`).
   *
   * Toutes les requêtes exécutées dans `fn` partagent la même transaction
   * PostgreSQL et la même configuration RLS. Un `throw` dans `fn` provoque
   * un `ROLLBACK` — la transaction est intégralement annulée.
   *
   * @param ctx Contexte tenant (au moins `{ userId, organizationIds }`)
   * @param fn  Closure exécutée avec le client transactionnel
   * @returns Le résultat de `fn`
   */
  async run<T>(
    ctx: TenantContext,
    fn: (q: TenantQuery) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await applyRlsContext(client, ctx);
      const result = await fn({
        query: async <R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params?: unknown[],
        ) => {
          const r = await client.query<R>(sql, params);
          return { rows: r.rows, rowCount: r.rowCount };
        },
      });
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  // ──────────────────────────────────────────────────────────────────────
  // MODE SYSTÈME (bypass RLS — pool admin)
  // ──────────────────────────────────────────────────────────────────────

  /**
   * Exécute `fn` dans une transaction **sans contexte RLS**
   * (`SET LOCAL row_security = off`) sur le pool admin (`postgres`).
   *
   * Appelé par `SqlRepository.queryAsSystem` / `queryOneAsSystem` /
   * `executeAsSystem`. Voir leur JSDoc pour les règles d'usage.
   *
   * ⚠️ Le rôle `postgres` (variable `DATABASE_URL_DIRECT`) est requis.
   *    `guc_api` n'a PAS `BYPASSRLS`.
   *
   * ⚠️ Pas de `set_config('app.user_id')` ici — la RLS est désactivée, les
   *    variables seraient lues mais ignorées.
   *
   * ⚠️ `statement_timeout` posé en `SET LOCAL` (5 s). Le pool a aussi 5 s en
   *    config, mais la redondance évite les oublis si quelqu'un clone
   *    `runAsSystem` dans un worker.
   *
   * @param fn Closure exécutée avec le client admin
   * @returns Le résultat de `fn`
   */
  async runAsSystem<T>(fn: (q: TenantQuery) => Promise<T>): Promise<T> {
    const client = await this.adminPool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL row_security = off');
      await client.query("SET LOCAL statement_timeout = '5000'");
      const result = await fn({
        query: async <R extends QueryResultRow = Record<string, unknown>>(
          sql: string,
          params?: unknown[],
        ) => {
          const r = await client.query<R>(sql, params);
          return { rows: r.rows, rowCount: r.rowCount };
        },
      });
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }
}
