/**
 * Rôle : Classe de base des dépôts SQL. Fournit les primitives de requête
 * paramétrées (`query`, `queryOne`, `execute`), les primitives **système**
 * (`queryAsSystem`, `queryOneAsSystem`, `executeAsSystem`) pour les lookups
 * publics/workers, la vérification du verrou optimiste (`assertRowVersion`),
 * et **délègue** à `common/pagination/cursor.ts` les helpers de pagination
 * keyset (`encodeCursor`, `decodeCursor`, `buildCursorClause`).
 *
 * Dépend de :
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`,
 *     `TenantContextRunner`, `TenantQuery`)
 *   - `apps/api/src/common/pagination/cursor.ts` (encode/decode/build)
 *
 * À respecter :
 *   - Jamais d'interpolation : toujours `$1`, `$2`, … (le runner garantit
 *     le passage de `params` au driver `pg`).
 *   - `row_version` incrémenté côté base par `bump_row_version()` ; la
 *     clause `WHERE row_version = $n` est à la charge de la sous-classe.
 *   - `withTenant` est protected : les sous-classes peuvent composer
 *     plusieurs requêtes dans la même transaction.
 *   - **`*AsSystem` : bypass RLS strictement limité** — voir les JSDoc
 *     individuels. Ne jamais utiliser pour une requête liée à la session
 *     utilisateur.
 *   - Aucun SQL métier ici — uniquement des primitives réutilisables.
 *
 * Migrations d'origine : 0011_row_level_security
 */

import { ConflictException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import {
  TenantContext,
  TenantContextRunner,
  TenantQuery,
} from './tenant-context';

/**
 * Classe de base des dépôts SQL.
 *
 * Fournit :
 *   - `withTenant(ctx, fn)` : transaction RLS-aware via `TenantContextRunner`
 *   - `query`, `queryOne`, `execute` : helpers paramétrés (jamais
 *     d'interpolation, toujours `$n`)
 *   - `queryAsSystem`, `queryOneAsSystem`, `executeAsSystem` : bypass RLS
 *     (pool admin) pour les lookups publics et workers
 *   - `encodeCursor`, `decodeCursor`, `buildCursorClause` : délégation à
 *     `common/pagination/cursor.ts` (source unique de vérité)
 *   - `assertRowVersion` : verrou optimiste `row_version`
 *
 * ⚠️ Aucune requête métier ici. Les dépôts de feature étendent cette classe
 * et composent leurs requêtes à partir de ces primitives.
 *
 * @example
 * ```ts
 * @Injectable()
 * export class InvoiceRepository extends SqlRepository {
 *   constructor(runner: TenantContextRunner) { super(runner); }
 *
 *   async list(ctx: TenantContext, limit = 50, cursor?: string) {
 *     const clause = this.buildCursorClause(cursor);
 *     const where = clause
 *       ? `WHERE deleted_at IS NULL AND ${clause.where}`
 *       : `WHERE deleted_at IS NULL`;
 *     const params = clause ? [...clause.params, limit] : [limit];
 *     return this.query<InvoiceRow>(
 *       ctx,
 *       `SELECT * FROM invoices ${where} ORDER BY created_at DESC, id DESC LIMIT $${params.length}`,
 *       params,
 *     );
 *   }
 * }
 * ```
 */
export abstract class SqlRepository {
  /**
   * @param runner Exécuteur transactionnel injecté par `DatabaseModule`.
   *               Utilise les pools `pg` singletons (`Pool` + `AdminPool`)
   *               partagés avec le reste de l'API.
   */
  constructor(protected readonly runner: TenantContextRunner) {}

  // ══════════════════════════════════════════════════════════════════════════
  // PRIMITIVE : transaction RLS-aware
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute `fn` dans une transaction RLS-aware.
   *
   * Toutes les requêtes exécutées dans `fn` partagent la même transaction
   * PostgreSQL et le même contexte RLS (`app.user_id`,
   * `app.organization_ids`). Un `throw` dans `fn` provoque un `ROLLBACK`.
   *
   * ⚠️ **Ne pas** appeler `withTenant` depuis `fn` : on ouvrirait une
   * transaction imbriquée (non supportée). Utiliser `query` / `queryOne` /
   * `execute` qui réutilisent la transaction courante — ou appeler
   * directement `q.query(sql, params)` sur le client fourni.
   *
   * @param ctx Contexte tenant (userId, organizationIds)
   * @param fn  Fonction qui reçoit le client transactionnel
   * @returns Le résultat de `fn`
   */
  protected async withTenant<T>(
    ctx: TenantContext,
    fn: (q: TenantQuery) => Promise<T>,
  ): Promise<T> {
    return this.runner.run(ctx, fn);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS PARAMÉTRÉS (RLS active)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute une requête SELECT et retourne toutes les lignes.
   *
   * ⚠️ Toujours paramétrer : `$1`, `$2`, … — jamais d'interpolation de
   * chaînes (risque d'injection SQL, contournement de la RLS).
   *
   * @param ctx    Contexte tenant
   * @param sql    Requête SQL paramétrée
   * @param params Paramètres positionnels (ordre = `$1`, `$2`, …)
   * @returns Toutes les lignes retournées
   *
   * @example
   * ```ts
   * const rows = await this.query<InvoiceRow>(
   *   ctx,
   *   'SELECT * FROM invoices WHERE organization_id = $1 AND status = $2',
   *   [organizationId, 'issued'],
   * );
   * ```
   */
  protected async query<T extends QueryResultRow>(
    ctx: TenantContext,
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return this.withTenant(ctx, async (q) => {
      const { rows } = await q.query<T>(sql, params);
      return rows;
    });
  }

  /**
   * Exécute une requête SELECT et retourne la première ligne, ou `null`.
   *
   * Convenance par-dessus `query` : `rows[0] ?? null`. À utiliser quand
   * la requête est censée retourner 0 ou 1 ligne (recherche par PK, par
   * contrainte unique).
   *
   * @param ctx    Contexte tenant
   * @param sql    Requête SQL paramétrée
   * @param params Paramètres positionnels
   * @returns La première ligne, ou `null` si aucune
   */
  protected async queryOne<T extends QueryResultRow>(
    ctx: TenantContext,
    sql: string,
    params: unknown[] = [],
  ): Promise<T | null> {
    const rows = await this.query<T>(ctx, sql, params);
    return rows[0] ?? null;
  }

  /**
   * Exécute une requête d'écriture (INSERT/UPDATE/DELETE) et retourne
   * le nombre de lignes affectées.
   *
   * ⚠️ Ne retourne **pas** les lignes insérées/modifiées : utiliser
   * `INSERT … RETURNING` + `queryOne` / `query` si la ligne est nécessaire.
   *
   * @param ctx    Contexte tenant
   * @param sql    Requête SQL paramétrée
   * @param params Paramètres positionnels
   * @returns Nombre de lignes affectées (`rowCount`, 0 si inconnu)
   *
   * @example
   * ```ts
   * const count = await this.execute(
   *   ctx,
   *   'UPDATE invoices SET status = $1 WHERE id = $2 AND row_version = $3',
   *   ['cancelled', id, rowVersion],
   * );
   * this.assertRowVersion(count, 'Facture');
   * ```
   */
  protected async execute(
    ctx: TenantContext,
    sql: string,
    params: unknown[] = [],
  ): Promise<number> {
    return this.withTenant(ctx, async (q) => {
      const { rowCount } = await q.query(sql, params);
      return rowCount ?? 0;
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS SYSTÈME (bypass RLS — pool admin)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute une requête **en contournant la RLS** — la requête tourne dans
   * une transaction dédiée avec `SET LOCAL row_security = off` sur le pool
   * admin (`DATABASE_URL_DIRECT`, rôle `postgres`).
   *
   * ⚠️ **À n'utiliser QUE pour des lookups publics non-ambigus** :
   *   - résolution d'une invitation par hash de jeton (preview + accept)
   *   - lookup d'une organisation pour affichage d'une invitation
   *   - workers qui traitent des événements asynchrones (outbox, webhooks)
   *
   * ⚠️ **JAMAIS** pour une lecture liée à la session utilisateur — dans ce
   *    cas utiliser `query` / `queryOne` / `execute` qui passent par le
   *    pool `guc_api` RLS-activé.
   *
   * Le `ctx` habituel est ignoré : cette méthode ne lit ni `app.user_id`
   * ni `app.organization_ids`.
   *
   * @param sql    Requête SQL paramétrée
   * @param params Paramètres positionnels
   * @returns Toutes les lignes
   */
  protected async queryAsSystem<T extends QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return this.runner.runAsSystem(async (q) => {
      const { rows } = await q.query<T>(sql, params);
      return rows;
    });
  }

  /**
   * Variante `queryOne` de `queryAsSystem` — retourne la première ligne,
   * ou `null`.
   *
   * Voir `queryAsSystem` pour les règles d'usage (bypass RLS strictement
   * limité aux lookups publics/workers).
   */
  protected async queryOneAsSystem<T extends QueryResultRow>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | null> {
    const rows = await this.queryAsSystem<T>(sql, params);
    return rows[0] ?? null;
  }

  /**
   * Variante `execute` de `queryAsSystem` — écriture **en contournant la
   * RLS**. Réservé aux workers et aux opérations de maintenance.
   *
   * ⚠️ Ne JAMAIS utiliser pour une écriture en réponse à une requête
   *    utilisateur (créer/consommer une invitation côté API authentifiée
   *    doit passer par `query` / `execute` normaux pour préserver la
   *    défense en profondeur).
   */
  protected async executeAsSystem(
    sql: string,
    params: unknown[] = [],
  ): Promise<number> {
    return this.runner.runAsSystem(async (q) => {
      const { rowCount } = await q.query(sql, params);
      return rowCount ?? 0;
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VERROU OPTIMISTE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Vérifie qu'un `UPDATE … WHERE id = $1 AND row_version = $2` a bien
   * affecté exactement une ligne.
   *
   * Le trigger `bump_row_version()` côté base incrémente `row_version` à
   * chaque `UPDATE`. Un `rowCount === 0` signifie que la ligne n'existe
   * plus **ou** qu'un autre processus l'a modifiée entre-temps — les deux
   * cas se traduisent par un conflit que le client doit résoudre par
   * rechargement + nouvelle tentative.
   *
   * @param rowCount Nombre de lignes affectées retourné par `execute()`
   * @param entity   Nom de l'entité (pour le message d'erreur) — ex.
   *                 `"Facture"`, `"Écriture comptable"`
   * @throws ConflictException (409) si `rowCount === 0`
   *
   * @example
   * ```ts
   * const count = await this.execute(
   *   ctx,
   *   `UPDATE invoices
   *      SET status = $1, cancelled_at = now(), cancelled_by = $2
   *    WHERE id = $3 AND row_version = $4`,
   *   ['cancelled', userId, id, rowVersion],
   * );
   * this.assertRowVersion(count, 'Facture');
   * ```
   */
  protected assertRowVersion(rowCount: number, entity = 'Ressource'): void {
    if (rowCount === 0) {
      throw new ConflictException(
        `${entity} modifiée entre-temps (row_version obsolète). ` +
          `Rechargez et réessayez.`,
      );
    }
  }
}
