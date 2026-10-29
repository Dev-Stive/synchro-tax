/**
 * Rôle : Dépôt SQL de la table `exchange_rates` (feature reference).
 * Seul point d'accès à la table depuis l'API. Toutes les requêtes
 * passent par `TenantContextRunner` (RLS appliquée par la base).
 *
 * ⚠️ **Table globale** — pas d'`organization_id`. La RLS de
 *    `exchange_rates` autorise :
 *      - SELECT à tout utilisateur authentifié (référentiel public)
 *      - INSERT **uniquement aux admins plateforme** ou au worker sync
 *        (policy `exchange_rates_platform_admin_write` — voir
 *        migration `0011_row_level_security`)
 *      - UPDATE et DELETE — **refusés par trigger** (`reject_mutation()`
 *        via `exchange_rates_append_only`) — même pour un admin
 *        plateforme. La table est append-only strict.
 *
 * ⚠️ **Pas de méthode `update()` ni `delete()`** — impossible par
 *    design (trigger DB). Une correction = un nouveau taux à une
 *    `rate_date` différente. Documenté dans la JSDoc de `insert()`.
 *
 * ⚠️ **PK = `id` (UUID)** — pas de `code` (contrairement à 4 autres
 *    référentiels). L'unicité métier est composite :
 *    `UNIQUE(base_currency, quote_currency, rate_date, source)`.
 *    Conséquence : pour un même couple `(pair, date)`, il peut y avoir
 *    jusqu'à 4 lignes (une par source). Le tri secondaire
 *    `is_fixed DESC` puis `recorded_at DESC` choisit la **meilleure**
 *    ligne pour la conversion.
 *
 * ⚠️ **Pagination keyset `(rate_date DESC, id DESC)`** — curseur
 *    opaque (`base64url(JSON.stringify({rateDate, id}))`). Cette
 *    table est la **seule** du module reference avec un curseur
 *    encodé (les 4 autres paginent sur `code ASC` brut).
 *
 * ⚠️ **`is_fixed` est DÉRIVÉ de `source`** — la méthode `insert()`
 *    calcule `is_fixed = (source === 'fixed_parity')` avant l'INSERT.
 *    Le caller ne peut PAS passer un `is_fixed` incohérent
 *    (CHECK DB `exchange_rates_fixed_source` → SQLSTATE 23514 → 409
 *    si tentative de bypass par INSERT direct).
 *
 * ⚠️ **Dépendance typage `date`** — la colonne `rate_date` est
 *    `date` en PG. Le driver `pg` retourne par défaut un `Date` JS
 *    (avec risque TZ). On **assume** que le projet configure un
 *    type parser custom (types.setTypeParser(1082, v => v)) qui
 *    retourne un `string` 'YYYY-MM-DD'. Si ce n'est pas le cas,
 *    adapter le mapping `row.rateDate` (via
 *    `row.rateDate.toISOString().slice(0, 10)`).
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts` (`query`, `queryOne`, `execute`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`, `TenantContextRunner`)
 *   - `./exchange-rates.dto.ts` (`ListExchangeRatesQuery`, `ExchangeRateSource`)
 *
 * Ressources DB touchées : `exchange_rates`.
 *
 * Migrations d'origine : `0004_reference_data`, `0011_row_level_security`
 */

import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  ExchangeRateSource,
  ListExchangeRatesQuery,
} from './exchange-rates.dto';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Row typée de la table `exchange_rates` — projection exacte des
 * colonnes métier (camelCase). Aucun champ sensible.
 *
 * ⚠️ `rate` est `string` (NUMERIC(20,10) sérialisé par le driver pour
 *    préserver la précision). `rateDate` est `string` YYYY-MM-DD
 *    (voir la note en tête de fichier sur le type parser).
 */
export interface ExchangeRatesRow {
  /** UUID PK (server-generated). */
  id: string;
  baseCurrency: string;
  quoteCurrency: string;
  /** NUMERIC(20,10) sérialisé en string. */
  rate: string;
  /** Date de validité 'YYYY-MM-DD'. */
  rateDate: string;
  source: ExchangeRateSource;
  sourceReference: string;
  /** Dérivé de `source` (fixed_parity → true). */
  isFixed: boolean;
  /** UUID de l'utilisateur, `null` si worker/seed. */
  recordedBy: string | null;
  recordedAt: Date;
}

/**
 * Input du `insert()`. Contrairement aux autres repos, il n'y a
 * **PAS de `CreateExchangeRateDto`** dans le fichier DTO — la table
 * est append-only et l'insertion passe **exclusivement** par le
 * worker `SyncExchangeRatesUseCase`. Ce type interne reflète
 * l'insertion programmatique.
 *
 * ⚠️ `isFixed` n'est **PAS** dans ce type — il est dérivé
 *    automatiquement de `source` (fixed_parity → true) par `insert()`.
 *    Un caller ne peut pas passer une valeur incohérente.
 */
export interface InsertExchangeRateInput {
  baseCurrency: string;
  quoteCurrency: string;
  /** NUMERIC(20,10) sérialisé en string. */
  rate: string;
  /** 'YYYY-MM-DD'. */
  rateDate: string;
  source: ExchangeRateSource;
  sourceReference: string;
  /** UUID de l'utilisateur qui enregistre (null si worker/seed). */
  recordedBy: string | null;
}

/**
 * Colonnes sélectionnées par tous les SELECT. Centralisé pour garantir
 * qu'on n'oublie pas une colonne et qu'on n'en ajoute pas une par
 * accident.
 */
const SELECT_COLUMNS = `
  id,
  base_currency    AS "baseCurrency",
  quote_currency   AS "quoteCurrency",
  rate,
  rate_date        AS "rateDate",
  source,
  source_reference AS "sourceReference",
  is_fixed         AS "isFixed",
  recorded_by      AS "recordedBy",
  recorded_at      AS "recordedAt"
`;

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS CURSEUR OPAQUE
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Encode le curseur keyset `(rateDate, id)` en base64url.
 *
 * Format : `base64url(JSON.stringify({ rateDate: 'YYYY-MM-DD', id: 'uuid' }))`.
 * Le curseur est **opaque** côté client (pas de `rateDate` / `id`
 * exposés dans le JSON de réponse).
 */
function encodeRateCursor(c: { rateDate: string; id: string }): string {
  return Buffer.from(JSON.stringify(c), 'utf-8').toString('base64url');
}

/**
 * Décode le curseur keyset. Lève une erreur si le format est invalide
 * (curseur corrompu, forgé, ou d'une ancienne version). Le filtre
 * global traduit en **400** (Bad Request).
 */
function decodeRateCursor(cursor: string): { rateDate: string; id: string } {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf-8'),
    );
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.rateDate !== 'string' ||
      typeof parsed.id !== 'string'
    ) {
      throw new Error('Format de curseur invalide');
    }
    return { rateDate: parsed.rateDate, id: parsed.id };
  } catch (err) {
    // Remonter une erreur claire — le filtre global la traduit en 400.
    throw new Error(
      `Curseur de pagination invalide: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// REPOSITORY
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dépôt SQL de la table `exchange_rates`.
 *
 * Les requêtes utilisent les helpers de `SqlRepository` (query,
 * queryOne, execute) qui posent le contexte RLS via le runner.
 */
@Injectable()
export class ExchangeRatesRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel RLS-aware (partagé avec
   *               `DatabaseModule`).
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — CONVERSION (utilisé par ConvertAmountUseCase)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche le taux **le plus récent** ≤ `date` pour la paire
   * `(baseCurrency, quoteCurrency)`.
   *
   * Utilisé par `ConvertAmountUseCase` :
   *   1. Cherche d'abord `(from, to)` via cette méthode
   *   2. Si absent, cherche via pivot EUR :
   *      `(from, EUR)` et `(EUR, to)` (deux appels supplémentaires)
   *   3. Si toujours absent → **404** `exchange_rates.not_found`
   *
   * **Tie-breaker** (plusieurs lignes même `rate_date`) :
   *   - `is_fixed DESC` : parité officielle prioritaire sur taux
   *     providers (une parité BEAC prime sur un taux OpenExchange)
   *   - `recorded_at DESC` : la plus récente parmi les mêmes parités
   *
   * ⚠️ Le mode `fallback last known` est **intentionnel** — un taux
   *    publié il y a 3 jours reste valide pour convertir aujourd'hui
   *    tant qu'aucun nouveau n'est publié (comportement attendu pour
   *    les parités fixes et les devises peu échangées).
   *
   * @param ctx           Contexte tenant (RLS)
   * @param baseCurrency  Devise de base (ex. `EUR`)
   * @param quoteCurrency Devise de cotation (ex. `XAF`)
   * @param date          Date de référence 'YYYY-MM-DD' (borne haute
   *                      inclusive)
   * @returns La ligne la plus récente ≤ date, ou `null` si aucun taux
   *          n'existe à cette date ou avant
   */
  async findByCurrencyPairAndDate(
    ctx: TenantContext,
    baseCurrency: string,
    quoteCurrency: string,
    date: string,
  ): Promise<ExchangeRatesRow | null> {
    return this.queryOne<ExchangeRatesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM exchange_rates
        WHERE base_currency = $1
          AND quote_currency = $2
          AND rate_date <= $3::date
        ORDER BY rate_date DESC, is_fixed DESC, recorded_at DESC
        LIMIT 1`,
      [baseCurrency, quoteCurrency, date],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — LISTE PAGINÉE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Liste paginée avec filtres.
   *
   * Tri : `rate_date DESC, id DESC` — clé composite stable et opaque.
   * Le curseur est `base64url(JSON.stringify({rateDate, id}))` —
   * opaque côté client.
   *
   * Filtres SQL dynamiques (chaque clause est paramétrée, jamais
   * interpolée). Les paramètres sont ajoutés dans l'ordre des `$n`.
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination (validés par Zod côté controller)
   * @returns `{ rows, nextCursor }` — `nextCursor` null si dernière page
   *
   * @throws Error si le curseur fourni est invalide (format JSON ou
   *         clés manquantes) → filtre global → 400 Bad Request
   */
  async list(
    ctx: TenantContext,
    query: ListExchangeRatesQuery,
  ): Promise<{ rows: ExchangeRatesRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.baseCurrency) {
      where.push(`base_currency = ${addParam(query.baseCurrency)}`);
    }
    if (query.quoteCurrency) {
      where.push(`quote_currency = ${addParam(query.quoteCurrency)}`);
    }
    if (query.rateDateFrom) {
      where.push(`rate_date >= ${addParam(query.rateDateFrom)}::date`);
    }
    if (query.rateDateTo) {
      where.push(`rate_date <= ${addParam(query.rateDateTo)}::date`);
    }
    if (query.source) {
      where.push(`source = ${addParam(query.source)}::exchange_rate_source`);
    }

    // Pagination keyset (rate_date, id) DESC — curseur opaque décodé.
    if (query.cursor) {
      const { rateDate, id } = decodeRateCursor(query.cursor);
      const pDate = addParam(rateDate);
      const pId = addParam(id);
      where.push(`(rate_date, id) < (${pDate}::date, ${pId}::uuid)`);
    }

    const limitParam = addParam(query.limit + 1); // +1 pour détecter next
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.query<ExchangeRatesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM exchange_rates
         ${whereSql}
         ORDER BY rate_date DESC, id DESC
         LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeRateCursor({ rateDate: last.rateDate, id: last.id })
        : null;

    return { rows: pageRows, nextCursor };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE — SYNC BATCH (utilisé par SyncExchangeRatesUseCase)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne le taux **le plus récent** pour chaque paire fournie, en
   * **une seule requête** (au lieu de N requêtes).
   *
   * Utilisé par `SyncExchangeRatesUseCase` pour décider quelles paires
   * insérer (append-only — on ne remplace pas, on ajoute). Le
   * use-case compare les `rateDate` retournées avec la `targetDate`
   * du sync :
   *   - `rateDate >= targetDate` → skip (déjà présent ou plus récent)
   *   - sinon → INSERT
   *
   * Implémentation : `DISTINCT ON (base_currency, quote_currency)`
   * avec `ORDER BY base_currency, quote_currency, rate_date DESC,
   * is_fixed DESC, recorded_at DESC` — même tie-breaker que
   * `findByCurrencyPairAndDate` (parité fixe prioritaire, puis la
   * plus récente).
   *
   * Le filtre `(base_currency, quote_currency) IN (SELECT * FROM
   * unnest($1, $2))` accepte un tableau de paires en une seule
   * passe — pas de SQL dynamique, pas de N appels.
   *
   * ⚠️ **Early return** si `pairs` est vide — pas de round-trip SQL.
   *
   * ⚠️ Retourne les lignes **uniquement** pour les paires qui ont au
   *    moins un taux. Les paires absentes de la réponse n'ont **aucun**
   *    taux en base → le use-case doit insérer.
   *
   * @param ctx   Contexte tenant (RLS)
   * @param pairs Paires à rechercher (tableau non vide ou early
   *              return). Chaque paire est `{ baseCurrency, quoteCurrency }`.
   * @returns Tableau de rows (au plus `pairs.length` éléments, un par
   *          paire existante)
   */
  async listLatestForPairs(
    ctx: TenantContext,
    pairs: ReadonlyArray<{ baseCurrency: string; quoteCurrency: string }>,
  ): Promise<ExchangeRatesRow[]> {
    if (pairs.length === 0) return [];

    const baseCurrencies = pairs.map((p) => p.baseCurrency);
    const quoteCurrencies = pairs.map((p) => p.quoteCurrency);

    return this.query<ExchangeRatesRow>(
      ctx,
      `SELECT
         id,
         base_currency    AS "baseCurrency",
         quote_currency   AS "quoteCurrency",
         rate,
         rate_date        AS "rateDate",
         source,
         source_reference AS "sourceReference",
         is_fixed         AS "isFixed",
         recorded_by      AS "recordedBy",
         recorded_at      AS "recordedAt"
       FROM (
         SELECT DISTINCT ON (base_currency, quote_currency) *
         FROM exchange_rates
         WHERE (base_currency, quote_currency) IN (
           SELECT * FROM unnest($1::char(3)[], $2::char(3)[])
         )
         ORDER BY base_currency, quote_currency, rate_date DESC, is_fixed DESC, recorded_at DESC
       ) sub`,
      [baseCurrencies, quoteCurrencies],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — APPEND-ONLY
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Insère un nouveau taux de change (append-only strict).
   *
   * ⚠️ **Seule voie d'écriture** — appelé **exclusivement** par
   *    `SyncExchangeRatesUseCase` (worker cron) ou par le seed initial.
   *    Aucun endpoint HTTP n'expose cette méthode — la table est un
   *    référentiel de confiance, pas une donnée utilisateur.
   *
   * ⚠️ **`isFixed` dérivé** — la méthode calcule
   *    `is_fixed = (source === 'fixed_parity')` avant l'INSERT. Le
   *    caller ne peut PAS passer un `is_fixed` incohérent.
   *
   * ⚠️ **Pas de `update()` ni `delete()`** — la table a un trigger
   *    `exchange_rates_append_only` qui rejette UPDATE et DELETE
   *    (même pour un admin plateforme). Une correction = INSERT d'un
   *    nouveau taux à une `rate_date` différente.
   *
   * ⚠️ **Conflits DB** :
   *    - `(base_currency, quote_currency, rate_date, source)` en
   *      doublon → SQLSTATE 23505 sur
   *      `exchange_rates_base_currency_quote_currency_rate_date_sourc_key`
   *      → **409** via le filtre global
   *    - `base_currency` ou `quote_currency` inexistant dans
   *      `currencies` → SQLSTATE 23503 → **400/409** via le filtre
   *    - `base_currency = quote_currency` → SQLSTATE 23514 sur
   *      `exchange_rates_distinct_currencies` → **409** via le filtre
   *
   * @param ctx   Contexte tenant
   * @param input Champs validés par le use-case (voir
   *              `InsertExchangeRateInput`)
   * @returns La ligne créée
   *
   * @throws Error si INSERT sans RETURNING (ne devrait jamais arriver)
   */
  async insert(
    ctx: TenantContext,
    input: InsertExchangeRateInput,
  ): Promise<ExchangeRatesRow> {
    // is_fixed est DÉRIVÉ de source (CHECK DB exchange_rates_fixed_source).
    // Le caller ne peut pas passer un isFixed incohérent.
    const isFixed = input.source === 'fixed_parity';

    const row = await this.queryOne<ExchangeRatesRow>(
      ctx,
      `INSERT INTO exchange_rates (
         base_currency, quote_currency, rate, rate_date,
         source, source_reference, is_fixed, recorded_by
       ) VALUES (
         $1, $2, $3::numeric, $4::date,
         $5::exchange_rate_source, $6, $7, $8
       )
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.baseCurrency,
        input.quoteCurrency,
        input.rate,
        input.rateDate,
        input.source,
        input.sourceReference,
        isFixed,
        input.recordedBy,
      ],
    );
    if (!row) throw new Error('exchange_rates: INSERT sans RETURNING');
    return row;
  }
}
