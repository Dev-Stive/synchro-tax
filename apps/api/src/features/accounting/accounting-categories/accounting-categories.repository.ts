/**
 * Rôle : Dépôt SQL de la table `accounting_categories`. Seul point
 * d'accès à la table depuis l'API. Toutes les requêtes passent par
 * `TenantContextRunner` (RLS appliquée par la base).
 *
 * ⚠️ **Table ORG-SCOPED** — chaque catégorie appartient à UNE
 *    organisation. La RLS (`accounting_categories_org_isolation`,
 *    migration `0011_row_level_security`) filtre par
 *    `organization_id = ANY(app_organization_ids())`. Un user voit
 *    uniquement les catégories de ses orgs actives.
 *
 *    ⚠️ **`ctx.organizationIds`** doit être posé par
 *    `OrganizationGuard` (qui résout `:organizationId` du path et
 *    vérifie l'appartenance). Sur les routes org-scoped, `ctx`
 *    contient déjà `organizationIds = [organizationId]`. Aucun
 *    filtrage supplémentaire n'est appliqué côté SQL.
 *
 * ⚠️ **PK = `id` (UUID)** — le path param du contrôleur est `:id`.
 *    Pour le lookup cross-feature par triplet `(kind, code)`, voir
 *    `findByCode(ctx, organizationId, kind, code)`.
 *
 * ⚠️ **Unicité métier `(organization_id, kind, code)`** — garantie
 *    par l'index `accounting_categories_organization_id_kind_code_key`.
 *    Un doublon sur ce triplet → SQLSTATE 23505 → **409** via le
 *    filtre global.
 *
 * ⚠️ **Champs IMMUABLES** : `organization_id`, `kind`, `code` — exclus
 *    du `UpdateAccountingCategoryDto`. Modifier l'un d'entre eux
 *    casserait la sémantique métier (catégorie « income » devenue
 *    « expense », code utilisé par les seeds, organisation
 *    changée pour une catégorie référencée par des écritures).
 *
 * ⚠️ **Pagination keyset `(created_at DESC, id DESC)`** — curseur
 *    opaque base64url (via `buildCursorClause` / `encodeCursor`),
 *    comme `users.repository.ts` / `roles.repository.ts`.
 *
 * ⚠️ **`delete()` = hard DELETE** — bloque sur FK
 *    `accounting_entries_category_id_organization_id_fkey` (NO ACTION)
 *    si la catégorie est référencée par une écriture → SQLSTATE 23503
 *    → **409** via le filtre global. Pour "retirer" une catégorie
 *    d'usage, préférer `update({ isActive: false })`.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts` (`query`, `queryOne`, `execute`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`, `TenantContextRunner`)
 *   - `apps/api/src/common/pagination/cursor.ts` (`buildCursorClause`, `encodeCursor`)
 *   - `./accounting-categories.dto.ts` (`ListAccountingCategoriesQuery`, `CreateAccountingCategoryDto`, `UpdateAccountingCategoryDto`, `AccountingEntryKind`)
 *
 * Ressources DB touchées : `accounting_categories`.
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import { Injectable } from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  AccountingEntryKind,
  CreateAccountingCategoryDto,
  ListAccountingCategoriesQuery,
  UpdateAccountingCategoryDto,
} from './accounting-categories.dto';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Row typée de la table `accounting_categories` — projection exacte
 * des colonnes métier (camelCase). Aucun champ sensible.
 */
export interface AccountingCategoriesRow {
  /** UUID PK (server-generated). */
  id: string;
  /** UUID de l'organisation propriétaire (FK `organizations.id`). */
  organizationId: string;
  /** `income` ou `expense`. Immuable. */
  kind: AccountingEntryKind;
  /** Code technique unique par `(organizationId, kind)`. Immuable. */
  code: string;
  /** Libellé affiché. */
  label: string;
  /** Catégorie activée pour les nouvelles écritures. */
  isActive: boolean;
  createdAt: Date;
}

/**
 * Colonnes sélectionnées par tous les SELECT. Centralisé pour garantir
 * qu'on n'oublie pas une colonne et qu'on n'en ajoute pas une par
 * accident.
 */
const SELECT_COLUMNS = `
  id,
  organization_id  AS "organizationId",
  kind::text       AS kind,
  code,
  label,
  is_active        AS "isActive",
  created_at       AS "createdAt"
`;

// ══════════════════════════════════════════════════════════════════════════════
// REPOSITORY
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dépôt SQL de la table `accounting_categories`.
 *
 * Les requêtes utilisent les helpers de `SqlRepository` (query,
 * queryOne, execute) qui posent le contexte RLS via le runner.
 */
@Injectable()
export class AccountingCategoriesRepository extends SqlRepository {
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
   * Cherche une catégorie par son UUID (PK).
   *
   * Utilisé par `GET /:id` et par les use-cases (`RecordEntryUseCase`,
   * `DetectDuplicatesUseCase`) qui vérifient qu'une catégorie existe
   * avant de créer / filtrer des écritures.
   *
   * @param ctx Contexte tenant (RLS filtre par `organization_id`)
   * @param id  UUID de la catégorie
   * @returns La ligne, ou `null`
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<AccountingCategoriesRow | null> {
    return this.queryOne<AccountingCategoriesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM accounting_categories WHERE id = $1`,
      [id],
    );
  }

  /**
   * Cherche une catégorie par son triplet unique
   * `(organizationId, kind, code)`.
   *
   * Utilisé par :
   *   - les seeds (création idempotente — `ON CONFLICT DO NOTHING` côté
   *     migration),
   *   - les use-cases cross-feature qui doivent résoudre une catégorie
   *     par son code (ex. import comptable CSV où la catégorie est
   *     fournie par code),
   *   - les tests d'intégration.
   *
   * @param ctx            Contexte tenant
   * @param organizationId UUID de l'organisation cible (explicite pour
   *                       ne PAS dépendre du contexte — permet de
   *                       vérifier une catégorie d'une org différente
   *                       que `ctx.organizationId`)
   * @param kind           `income` ou `expense`
   * @param code           Code technique (snake_case)
   * @returns La ligne, ou `null`
   */
  async findByCode(
    ctx: TenantContext,
    organizationId: string,
    kind: AccountingEntryKind,
    code: string,
  ): Promise<AccountingCategoriesRow | null> {
    return this.queryOne<AccountingCategoriesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM accounting_categories
        WHERE organization_id = $1
          AND kind = $2::entry_kind
          AND code = $3
        LIMIT 1`,
      [organizationId, kind, code],
    );
  }

  /**
   * Liste paginée avec filtres.
   *
   * Tri : `created_at DESC, id DESC` — clé composite stable. Le curseur
   * encode `{createdAt, id}` en base64url (via `encodeCursor`).
   *
   * Filtres SQL dynamiques (chaque clause est paramétrée, jamais
   * interpolée). Les paramètres sont ajoutés dans l'ordre des `$n`.
   *
   * @param ctx   Contexte tenant (RLS filtre par `organization_id`)
   * @param query Filtres + pagination (validés par Zod côté controller)
   * @returns `{ rows, nextCursor }` — `nextCursor` null si dernière page
   */
  async list(
    ctx: TenantContext,
    query: ListAccountingCategoriesQuery,
  ): Promise<{ rows: AccountingCategoriesRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.kind) {
      where.push(`kind = ${addParam(query.kind)}::entry_kind`);
    }
    if (query.isActive !== undefined) {
      where.push(`is_active = ${addParam(query.isActive)}`);
    }
    if (query.q) {
      // Escape `%` et `_` pour éviter le pattern injection ILIKE.
      const pattern = `%${query.q.replace(/[%_]/g, '\\$&')}%`;
      const p = addParam(pattern);
      where.push(
        `(label ILIKE ${p} ESCAPE '\\' OR code ILIKE ${p} ESCAPE '\\')`,
      );
    }

    // Pagination keyset (created_at, id) DESC
    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1); // +1 pour détecter next
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.query<AccountingCategoriesRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM accounting_categories
         ${whereSql}
         ORDER BY created_at DESC, id DESC
         LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt, id: last.id })
        : null;

    return { rows: pageRows, nextCursor };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle catégorie comptable.
   *
   * ⚠️ **RLS** : `organization_id` DOIT correspondre à une org dont
   *    l'utilisateur est membre actif — sinon la policy d'INSERT
   *    (`accounting_categories_insert`) rejette avec 42501 →
   *    **403** via le filtre.
   *
   * ⚠️ **Unicité composite** : `(organizationId, kind, code)` —
   *    violation → SQLSTATE 23505 → **409** via le filtre global.
   *
   * ⚠️ **FK `organization_id`** : si l'org n'existe pas (ne devrait
   *    jamais arriver — `OrganizationGuard` l'a déjà validée),
   *    SQLSTATE 23503 → **409**.
   *
   * @param ctx            Contexte tenant
   * @param organizationId UUID de l'organisation propriétaire
   * @param input          Champs validés par
   *                       `CreateAccountingCategorySchema`
   * @returns La ligne créée
   *
   * @throws Error si INSERT sans RETURNING (ne devrait jamais arriver)
   */
  async create(
    ctx: TenantContext,
    organizationId: string,
    input: CreateAccountingCategoryDto,
  ): Promise<AccountingCategoriesRow> {
    const row = await this.queryOne<AccountingCategoriesRow>(
      ctx,
      `INSERT INTO accounting_categories (
         organization_id, kind, code, label, is_active
       ) VALUES (
         $1, $2::entry_kind, $3, $4, $5
       )
       RETURNING ${SELECT_COLUMNS}`,
      [organizationId, input.kind, input.code, input.label, input.isActive],
    );
    if (!row) throw new Error('accounting_categories: INSERT sans RETURNING');
    return row;
  }

  /**
   * Met à jour partiellement une catégorie (patch).
   *
   * ⚠️ **`kind` et `code` IMMUABLES** — `UpdateAccountingCategoryDto`
   *    n'expose QUE `label` et `isActive`. Modifier l'un d'entre eux
   *    casserait les écritures historiques (référence par UUID) et les
   *    seeds (référence par code).
   *
   * ⚠️ **Body vide** : si aucun champ n'est fourni, retourne l'état
   *    courant SANS exécuter d'UPDATE inutile (sémantique PATCH
   *    idempotente).
   *
   * @param ctx  Contexte tenant (RLS)
   * @param id   UUID de la catégorie à modifier
   * @param dto  Champs à modifier (validés par
   *             `UpdateAccountingCategorySchema`)
   * @returns La ligne mise à jour, ou `null` si introuvable
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateAccountingCategoryDto,
  ): Promise<AccountingCategoriesRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (dto.label !== undefined) {
      sets.push(`label = ${addParam(dto.label)}`);
    }
    if (dto.isActive !== undefined) {
      sets.push(`is_active = ${addParam(dto.isActive)}`);
    }

    if (sets.length === 0) {
      // Aucun champ — renvoyer l'état courant sans UPDATE inutile.
      return this.findById(ctx, id);
    }

    const idParam = addParam(id);

    return this.queryOne<AccountingCategoriesRow>(
      ctx,
      `UPDATE accounting_categories
          SET ${sets.join(', ')}
        WHERE id = ${idParam}
        RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  /**
   * Supprime définitivement une catégorie (hard DELETE).
   *
   * ⚠️ **FK bloquante** : si la catégorie est référencée par au moins
   *    une écriture (`accounting_entries.category_id`), le DELETE
   *    échoue avec SQLSTATE 23503 → **409 Conflict** via le filtre
   *    global. Aucune alternative (pas de soft-delete dédié) — pour
   *    "retirer" une catégorie d'usage, préférer
   *    `update({ isActive: false })`.
   *
   * @param ctx Contexte tenant (RLS)
   * @param id  UUID de la catégorie
   * @returns `true` si la ligne a été supprimée, `false` si elle
   *          n'existait pas
   */
  async delete(ctx: TenantContext, id: string): Promise<boolean> {
    const count = await this.execute(
      ctx,
      `DELETE FROM accounting_categories WHERE id = $1`,
      [id],
    );
    return count > 0;
  }
}
