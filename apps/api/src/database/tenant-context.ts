/**
 * Rôle : TenantContextRunner.run(ctx, fn) — ouvre une transaction, pose
 * set_config('app.user_id', ..., true) et set_config('app.organization_ids',
 * '{...}', true), exécute fn, commit ou rollback. SEULE porte d'accès aux
 * tables soumises à RLS.
 *
 * Dépend de : apps/api/src/database/pool.ts
 *
 * Ressources DB touchées : organization_memberships (via RLS)
 *
 * À respecter :
 *   - Une transaction par opération du dépôt.
 *   - Jamais le rôle propriétaire — seul guc_api est utilisé.
 *   - set_config avec 'true' (LOCAL à la transaction) : pas de fuite.
 *   - Timeout transaction = 5000 ms (statement_timeout posé en SET LOCAL).
 *   - Les politiques RLS doivent utiliser
 *     NULLIF(current_setting('app.user_id', true), '')::uuid
 *     pour gérer le cas anonyme.
 */

import { Injectable } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { Pool } from './pool';

/**
 * Contexte tenant posé sur chaque requête HTTP par les guards.
 * - `userId` : null pour les opérations anonymes (login, register).
 * - `organizationIds` : toutes les organisations accessibles (RLS multi-org).
 */
export interface TenantContext {
  userId: string | null;
  organizationIds: string[];
}

/**
 * Client transactionnel fourni à la fonction de rappel.
 * `R` doit étendre `QueryResultRow` (contrainte `pg`).
 */
export interface TenantQuery {
  query: <R extends QueryResultRow = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ) => Promise<{ rows: R[]; rowCount: number | null }>;
}

/**
 * Pose les variables de session RLS dans la transaction courante.
 *
 * - `app.user_id` : chaîne vide si anonyme (les policies doivent utiliser
 *   `NULLIF(..., '')::uuid`).
 * - `app.organization_ids` : tableau Postgres (cast uuid[] côté policy).
 * - `statement_timeout` et `idle_in_transaction_session_timeout` posés en
 *   LOCAL pour borner les transactions.
 *
 * @internal
 */
async function applyRlsContext(
  client: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
  ctx: TenantContext,
): Promise<void> {
  // Bornes de transaction (défense en profondeur, en plus de pool.ts)
  await client.query("SET LOCAL statement_timeout = '5000'");
  await client.query("SET LOCAL idle_in_transaction_session_timeout = '10000'");

  // Contexte RLS — passé en paramètre pour éviter toute injection
  await client.query(
    "SELECT set_config('app.user_id', $1, true), set_config('app.organization_ids', $2, true)",
    [ctx.userId ?? '', ctx.organizationIds],
  );
}

/**
 * Exécuteur transactionnel injecté par Nest. Les dépôts l'utilisent via
 * `SqlRepository`, en partageant le pool fourni par `DatabaseModule`.
 */
@Injectable()
export class TenantContextRunner {
  constructor(private readonly pool: Pool) {}

  /**
   * Exécute `fn` dans une transaction RLS-aware.
   *
   * @param ctx Contexte tenant
   * @param fn Fonction qui reçoit le client transactionnel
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
}
