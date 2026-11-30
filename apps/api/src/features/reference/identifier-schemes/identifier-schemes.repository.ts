/**
 * Rôle : Dépôt SQL de la table `identifier_schemes` (feature
 * reference). Seul point d'accès à la table depuis l'API. Toutes les
 * requêtes passent par `TenantContextRunner` (RLS appliquée par la
 * base).
 *
 * ⚠️ **Table globale** — pas d'`organization_id`. La RLS de
 *    `identifier_schemes` autorise :
 *      - SELECT à tout utilisateur authentifié (référentiel public)
 *      - INSERT/UPDATE/DELETE **uniquement aux admins plateforme**
 *        (policy `identifier_schemes_platform_admin_write` — voir
 *        migration).
 *    `ctx.organizationIds` n'est pas utilisé par les policies mais
 *    reste passé au `TenantContextRunner` (contrat uniforme).
 *
 * ⚠️ **PK = `code` (string, snake_case)** — comme `countries` /
 *    `currencies` / `locales`. Les méthodes `findByCode` / `update` /
 *    `delete` prennent `code` en argument (et non `id`). Le path
 *    param du contrôleur est `:code`.
 *
 * ⚠️ **`country_code` nullable** — un schéma peut être **global**
 *    (`NULL`) ou **national**. Le `listByCountry` filtre uniquement
 *    sur les schémas nationaux (`country_code = $1`) — les schémas
 *    globaux ne sont **pas** inclus, par choix explicite (le frontend
 *    qui veut la liste complète appelle `list()` sans filtre).
 *
 * ⚠️ **Invariant `format_regex` / `format_confirmed`** — CHECK DB
 *    `identifier_schemes_regex_needs_confirmation` :
 *    `format_regex IS NULL OR format_confirmed = TRUE`.
 *    Le repo **ne fait PAS** de pré-check applicatif — le DTO Zod
 *    (`Create` et `Update` schemas) applique l'invariant en amont.
 *    Si un appel direct au repo passe un `format_regex` non null sans
 *    `format_confirmed = true`, la DB rejette avec SQLSTATE 23514 →
 *    **409** via le filtre global. C'est le filet de sécurité.
 *
 * ⚠️ **Pas de `created_at`, pas de `updated_at`, pas de
 *    `row_version`** — référentiel pur (voir dictionnaire de données).
 *    Pas de verrou optimiste : writes concurrents suivent la
 *    sémantique PostgreSQL standard (dernier write gagne).
 *
 * ⚠️ **Pagination keyset `code ASC`** — le curseur est simplement le
 *    dernier `code` de la page précédente (pas d'encodage base64, la
 *    clé est déjà URL-safe). `WHERE code > $cursor`.
 *
 * ⚠️ **`delete()` = hard DELETE** — peut échouer sur FK
 *    `ON DELETE NO ACTION` (`organization_identifiers.scheme_code`,
 *    `business_parties.tax_identifier_scheme`). Le filtre global
 *    traduit SQLSTATE 23503 en **409 Conflict**. Pour "retirer" un
 *    schéma d'usage, préférer `update({ isEnabled: false })`
 *    (soft-disable).
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts` (`query`, `queryOne`, `execute`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`, `TenantContextRunner`)
 *   - `./identifier-schemes.dto.ts` (`ListIdentifierSchemesQuery`, `CreateIdentifierSchemeDto`, `UpdateIdentifierSchemeDto`, `IdentifierSchemeKind`)
 *
 * Ressources DB touchées : `identifier_schemes`.
 *
 * Migrations d'origine : `0004_reference_data`, `0011_row_level_security`
 */

import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  CreateIdentifierSchemeDto,
  IdentifierSchemeKind,
  ListIdentifierSchemesQuery,
  UpdateIdentifierSchemeDto,
} from './identifier-schemes.dto';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Row typée de la table `identifier_schemes` — projection exacte des
 * colonnes métier (camelCase). Aucun champ sensible.
 */
export interface IdentifierSchemesRow {
  /** Code technique unique global (PK, snake_case). */
  code: string;
  /** Code pays ISO 3166-1 alpha-2 (`null` = schéma global). */
  countryCode: string | null;
  kind: IdentifierSchemeKind;
  label: string;
  /** Exemple fictif de valeur (null si aucun exemple n'est renseigné). */
  exampleValue: string | null;
  /** Regex de format (non null uniquement si `formatConfirmed = true`). */
  formatRegex: string | null;
  /** Format confirmé par une source officielle. */
  formatConfirmed: boolean;
  /** Schéma activé pour les nouvelles saisies. */
  isEnabled: boolean;
}

/**
 * Colonnes sélectionnées par tous les SELECT. Centralisé pour garantir
 * qu'on n'oublie pas une colonne et qu'on n'en ajoute pas une par
 * accident.
 */
const SELECT_COLUMNS = `
  code,
  country_code     AS "countryCode",
  kind,
  label,
  example_value    AS "exampleValue",
  format_regex     AS "formatRegex",
  format_confirmed AS "formatConfirmed",
  is_enabled       AS "isEnabled"
`;

// ══════════════════════════════════════════════════════════════════════════════
// REPOSITORY
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dépôt SQL de la table `identifier_schemes`.
 *
 * Les requêtes utilisent les helpers de `SqlRepository` (query,
 * queryOne, execute) qui posent le contexte RLS via le runner.
 */
@Injectable()
export class IdentifierSchemesRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel RLS-aware (partagé avec
   *               `DatabaseModule`).
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche un schéma d'identifiant par son code technique.
   *
   * @param ctx  Contexte tenant (RLS)
   * @param code Code technique (ex. `cm_niu`, `iban`)
   * @returns La ligne, ou `null`
   */
  async findByCode(
    ctx: TenantContext,
    code: string,
  ): Promise<IdentifierSchemesRow | null> {
    return this.queryOne<IdentifierSchemesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM identifier_schemes WHERE code = $1`,
      [code],
    );
  }

  /**
   * Liste paginée avec filtres.
   *
   * Tri : `code ASC` — curseur keyset = dernier `code` de la page
   * précédente (`WHERE code > $cursor`). Le curseur est directement
   * le code technique, jamais encodé.
   *
   * Filtres SQL dynamiques (chaque clause est paramétrée, jamais
   * interpolée). Les paramètres sont ajoutés dans l'ordre des `$n`.
   *
   * ⚠️ **`countryCode` filtre strictement** — si `countryCode = 'CM'`,
   *    seuls les schémas nationaux camerounais sont retournés. Les
   *    schémas globaux (`country_code = NULL`) ne sont **pas** inclus.
   *    Pour tout voir, appeler `list()` sans filtre `countryCode`.
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination (validés par Zod côté controller)
   * @returns `{ rows, nextCursor }` — `nextCursor` null si dernière page
   */
  async list(
    ctx: TenantContext,
    query: ListIdentifierSchemesQuery,
  ): Promise<{ rows: IdentifierSchemesRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.countryCode) {
      where.push(`country_code = ${addParam(query.countryCode)}`);
    }
    if (query.kind) {
      where.push(`kind = ${addParam(query.kind)}`);
    }
    if (query.isEnabled !== undefined) {
      where.push(`is_enabled = ${addParam(query.isEnabled)}`);
    }

    if (query.q) {
      const term = `%${query.q}%`;
      const qParam = addParam(term);
      where.push(`(label ILIKE ${qParam} OR code ILIKE ${qParam})`);
    }

    // Curseur keyset : WHERE code > $cursor
    if (query.cursor) {
      where.push(`code > ${addParam(query.cursor)}`);
    }

    const limitParam = addParam(query.limit + 1); // +1 pour détecter next
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.query<IdentifierSchemesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM identifier_schemes
         ${whereSql}
         ORDER BY code ASC
         LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const nextCursor =
      hasMore && pageRows.length > 0
        ? pageRows[pageRows.length - 1].code
        : null;

    return { rows: pageRows, nextCursor };
  }

  /**
   * Liste les schémas d'identifiant d'un pays donné (**nationaux
   * uniquement** — les schémas globaux `country_code = NULL` ne sont
   * pas inclus). Triés par `code ASC` (ordre de seed).
   *
   * Pas de pagination — un pays a typiquement 2 à 6 schémas (NIU,
   * RCCM, CNI, CNPS, etc.).
   *
   * @param ctx         Contexte tenant
   * @param countryCode Code pays ISO 3166-1 alpha-2
   * @returns Tableau de rows (vide si aucun schéma national pour ce
   *          pays)
   */
  async listByCountry(
    ctx: TenantContext,
    countryCode: string,
  ): Promise<IdentifierSchemesRow[]> {
    return this.query<IdentifierSchemesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM identifier_schemes
        WHERE country_code = $1
        ORDER BY code ASC`,
      [countryCode],
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée un nouveau schéma d'identifiant.
   *
   * ⚠️ **RLS** : seule une policy admin plateforme autorise l'INSERT
   *    (voir migration `0011_row_level_security`). Un appel non-admin
   *    échoue avec `42501 insufficient_privilege` → 403 via le filtre.
   *
   * ⚠️ **Conflits DB** :
   *    - `code` déjà existant → SQLSTATE 23505 → **409** via le filtre
   *    - `country_code` inexistant dans `countries` → SQLSTATE 23503
   *      → **400/409** via le filtre (si `countryCode` non null)
   *    - `format_regex` non null + `format_confirmed = false` →
   *      SQLSTATE 23514 → **409** via le filtre (CHECK
   *      `identifier_schemes_regex_needs_confirmation`)
   *
   * ⚠️ **Invariant `format_regex` / `format_confirmed`** : le DTO Zod
   *    (`CreateIdentifierSchemeSchema.refine()`) refuse en amont. Le
   *    repo ne fait **pas** de pré-check — la DB est le filet de
   *    sécurité.
   *
   * @param ctx   Contexte tenant
   * @param input Champs validés par `CreateIdentifierSchemeSchema`
   * @returns La ligne créée
   *
   * @throws Error si INSERT sans RETURNING (ne devrait jamais arriver)
   */
  async create(
    ctx: TenantContext,
    input: CreateIdentifierSchemeDto,
  ): Promise<IdentifierSchemesRow> {
    const row = await this.queryOne<IdentifierSchemesRow>(
      ctx,
      `INSERT INTO identifier_schemes (
         code, country_code, kind, label, example_value, format_regex,
         format_confirmed, is_enabled
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.code,
        input.countryCode ?? null,
        input.kind,
        input.label,
        input.exampleValue ?? null,
        input.formatRegex ?? null,
        input.formatConfirmed,
        input.isEnabled,
      ],
    );
    if (!row) throw new Error('identifier_schemes: INSERT sans RETURNING');
    return row;
  }

  /**
   * Met à jour partiellement un schéma d'identifiant (patch).
   *
   * Chaque champ fourni devient un `SET` explicite. Aucun champ non
   * listé n'est modifié. `code` (PK) et `country_code` (sémantique FK)
   * sont **immuables** — exclus du `UpdateIdentifierSchemeDto` par
   * construction.
   *
   * ⚠️ **Body vide** : si aucun champ n'est fourni, retourne l'état
   *    courant SANS exécuter d'UPDATE inutile (idempotence PATCH).
   *
   * ⚠️ **RLS** : policy admin plateforme (même contrainte que
   *    `create`).
   *
   * ⚠️ **Invariant `format_regex` / `format_confirmed`** : le DTO Zod
   *    (`UpdateIdentifierSchemeSchema.refine()`) impose :
   *      - si `formatRegex` est fourni (non null) → `formatConfirmed`
   *        DOIT être `true` dans le même patch
   *      - si `formatConfirmed` est `false` → `formatRegex` DOIT être
   *        explicitement `null` dans le même patch
   *    Le repo ne fait **pas** de pré-check — il SET ce qui est dans
   *    le DTO. Si l'invariant n'est pas respecté (client qui bypass
   *    le pipe), la DB rejette avec SQLSTATE 23514 → 409 via le
   *    filtre.
   *
   * @param ctx  Contexte tenant
   * @param code Code technique du schéma à modifier (PK)
   * @param dto  Champs à modifier (validés par
   *             `UpdateIdentifierSchemeSchema`)
   * @returns La ligne mise à jour, ou `null` si le schéma n'existe pas
   */
  async update(
    ctx: TenantContext,
    code: string,
    dto: UpdateIdentifierSchemeDto,
  ): Promise<IdentifierSchemesRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (dto.kind !== undefined) sets.push(`kind = ${addParam(dto.kind)}`);
    if (dto.label !== undefined) {
      sets.push(`label = ${addParam(dto.label)}`);
    }
    if (dto.exampleValue !== undefined) {
      sets.push(`example_value = ${addParam(dto.exampleValue)}`);
    }
    if (dto.formatRegex !== undefined) {
      sets.push(`format_regex = ${addParam(dto.formatRegex)}`);
    }
    if (dto.formatConfirmed !== undefined) {
      sets.push(`format_confirmed = ${addParam(dto.formatConfirmed)}`);
    }
    if (dto.isEnabled !== undefined) {
      sets.push(`is_enabled = ${addParam(dto.isEnabled)}`);
    }

    if (sets.length === 0) {
      // Aucun champ — renvoyer l'état courant sans UPDATE inutile.
      return this.findByCode(ctx, code);
    }

    const codeParam = addParam(code);

    return this.queryOne<IdentifierSchemesRow>(
      ctx,
      `UPDATE identifier_schemes
          SET ${sets.join(', ')}
        WHERE code = ${codeParam}
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Supprime définitivement un schéma d'identifiant (hard DELETE).
   *
   * ⚠️ **FK bloquante** : si le schéma est référencé par un
   *    identifiant d'organisation
   *    (`organization_identifiers.scheme_code`) ou par un tiers
   *    (`business_parties.tax_identifier_scheme`), le DELETE échoue
   *    avec SQLSTATE 23503 → **409 Conflict** via le filtre global.
   *    Pour "retirer" un schéma d'usage, préférer
   *    `update({ isEnabled: false })` (soft-disable).
   *
   * ⚠️ **RLS** : policy admin plateforme.
   *
   * @param ctx  Contexte tenant
   * @param code Code technique du schéma (PK)
   * @returns `true` si la ligne a été supprimée, `false` si elle
   *          n'existait pas
   */
  async delete(ctx: TenantContext, code: string): Promise<boolean> {
    const count = await this.execute(
      ctx,
      `DELETE FROM identifier_schemes WHERE code = $1`,
      [code],
    );
    return count > 0;
  }
}
