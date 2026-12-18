/**
 * Rôle : Dépôt SQL de la table `platform_role_assignments`. Seul point
 * d'accès à la table depuis l'API. Toutes les requêtes passent par
 * `TenantContextRunner` (RLS appliquée par la base).
 *
 * ⚠️ **Table append-only avec révocation sémantique** :
 *    - **AUCUN `delete()`** — un hard delete détruirait le trail
 *      d'audit (qui doit être permanent, même après révocation).
 *    - **AUCUN `update()`** générique — la seule mutation autorisée
 *      est `revoke()`, qui positionne `revoked_at` + `revoked_by`.
 *    - **AUCUN `unrevoke()`** — la révocation est **terminale**. Pour
 *      re-accorder le rôle, créer une nouvelle assignation.
 *    Ces règles sont des **invariants de sécurité** (audit RGPD,
 *    traçabilité des accès plateforme). Un dev qui tenterait d'ajouter
 *    un `delete()` casserait la conformité.
 *
 * ⚠️ **Unicité partielle `(user_id, role_id) WHERE revoked_at IS NULL`**
 *    — garantie par l'index `platform_role_assignments_active_key`.
 *    Conséquence : un même user ne peut avoir qu'une seule assignation
 *    active par rôle plateforme. Une tentative d'INSERT en doublon
 *    → SQLSTATE 23505 → **409 Conflict** via le filtre global.
 *
 *    ⚠️ **Le repo NE FAIT PAS de pré-check** — pas de `SELECT`
 *    préalable avant l'INSERT. Un pré-check créerait un TOCTOU
 *    (deux requêtes concurrentes passeraient le check et l'une
 *    échouerait à l'INSERT). Laisser la DB rejeter est la seule
 *    approche correcte.
 *
 * ⚠️ **`create()` — `reason` ≥ 5 chars** — CHECK DB
 *    `platform_role_assignments_reason_check` (`char_length(btrim(reason)) >= 5`).
 *    Le repo **NE FAIT PAS** de pré-check — Zod rejette en amont
 *    (400), la DB confirme (23514 → 409) si un appel direct bypass le
 *    pipe. Défense en profondeur.
 *
 * ⚠️ **`revoke()` — paramètre `reason` NON persisté** — la table n'a
 *    **pas** de colonne `revocation_reason`. Le motif est journalisé
 *    par le **service** dans `audit_events.reason` (action
 *    `access.platform_role.revoked`). Le repo accepte `reason` pour
 *    la **symétrie d'interface** avec le service (qui le valide via
 *    Zod) mais ne le stocke pas. Voir JSDoc de `revoke()`.
 *
 * ⚠️ **`revoke()` idempotent côté SQL** — utilise
 *    `WHERE id = $1 AND revoked_at IS NULL`. Un second `revoke()` sur
 *    la même row retourne `null` (rien n'est mis à jour). Le service
 *    décide du mapping (404 si id introuvable, 409 si déjà révoqué).
 *
 * ⚠️ **FK NO ACTION sur `user_id`, `role_id`, `granted_by`,
 *    `revoked_by`** — impossible de supprimer un user ou un rôle
 *    référencé par une assignation (même révoquée). C'est volontaire :
 *    l'audit trail doit rester exploitable.
 *
 * ⚠️ **Pagination keyset `(granted_at DESC, id DESC)`** — curseur
 *    opaque base64url (via `buildCursorClause` / `encodeCursor`),
 *    comme `users.repository.ts` et `roles.repository.ts`. La clé
 *    composite garantit la stabilité même quand plusieurs
 *    assignations partagent le même timestamp (seed massif).
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts` (`query`, `queryOne`, `execute`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`, `TenantContextRunner`)
 *   - `apps/api/src/common/pagination/cursor.ts` (`buildCursorClause`, `encodeCursor`)
 *   - `./platform-role-assignments.dto.ts` (`ListPlatformRoleAssignmentsQuery`)
 *
 * Ressources DB touchées : `platform_role_assignments`.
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
import type { ListPlatformRoleAssignmentsQuery } from './platform-role-assignments.dto';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Row typée de la table `platform_role_assignments` — projection
 * exacte des colonnes métier (camelCase). Aucun champ sensible.
 */
export interface PlatformRoleAssignmentsRow {
  /** UUID PK (server-generated). */
  id: string;
  /** UUID de l'utilisateur (FK `users.id`). */
  userId: string;
  /** UUID du rôle plateforme (FK `roles.id`, scope=`platform`). */
  roleId: string;
  /** Motif d'attribution (persisté, ≥ 5 chars). */
  reason: string;
  /** UUID de l'admin plateforme qui a créé (FK `users.id`). */
  grantedBy: string;
  grantedAt: Date;
  /** Date de révocation, ou `null` si active. */
  revokedAt: Date | null;
  /** UUID de l'admin qui a révoqué, ou `null` si active. */
  revokedBy: string | null;
}

/**
 * Colonnes sélectionnées par tous les SELECT. Centralisé pour garantir
 * qu'on n'oublie pas une colonne et qu'on n'en ajoute pas une par
 * accident.
 */
const SELECT_COLUMNS = `
  id,
  user_id     AS "userId",
  role_id     AS "roleId",
  reason,
  granted_by  AS "grantedBy",
  granted_at  AS "grantedAt",
  revoked_at  AS "revokedAt",
  revoked_by  AS "revokedBy"
`;

// ══════════════════════════════════════════════════════════════════════════════
// REPOSITORY
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Dépôt SQL de la table `platform_role_assignments`.
 *
 * Les requêtes utilisent les helpers de `SqlRepository` (query,
 * queryOne, execute) qui posent le contexte RLS via le runner.
 */
@Injectable()
export class PlatformRoleAssignmentsRepository extends SqlRepository {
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
   * Cherche une assignation par son UUID (PK).
   *
   * Utilisé par le service pour :
   *   - vérifier l'existence avant un `revoke` (distinguer 404 vs 409
   *     « already revoked ») ;
   *   - alimenter `GET /v1/access/platform-roles/:id`.
   *
   * @param ctx Contexte tenant (RLS)
   * @param id  UUID de l'assignation
   * @returns La ligne, ou `null`
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<PlatformRoleAssignmentsRow | null> {
    return this.queryOne<PlatformRoleAssignmentsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM platform_role_assignments
        WHERE id = $1`,
      [id],
    );
  }

  /**
   * Liste **toutes les assignations actives** d'un utilisateur
   * (`user_id = $1 AND revoked_at IS NULL`), triées par
   * `granted_at DESC` (les plus récentes d'abord).
   *
   * Utilisé par :
   *   - `PlatformRoleGuard` (runtime) — pour vérifier si un user a
   *     **au moins un** rôle plateforme actif (via
   *     `assignments.length > 0`) ;
   *   - `AssignPlatformRoleUseCase` — pour vérifier qu'aucune
   *     assignation active n'existe avant d'en créer une nouvelle
   *     (pré-check côté service, différent du pré-check côté repo) ;
   *   - Frontend `GET /v1/me/platform-roles` — pour afficher les
   *     badges « Platform admin », « Support agent », etc.
   *
   * ⚠️ **Pas de pagination** — un utilisateur a au plus 3 rôles
   *    plateforme actifs simultanément (contrainte métier). Un tableau
   *    de 3 lignes max.
   *
   * ⚠️ **`revoked_at IS NULL` strict** — les assignations révoquées
   *    sont exclues. Pour l'historique complet, utiliser `list` avec
   *    `isActive=false` (ou sans filtre).
   *
   * ⚠️ **Tri `granted_at DESC`** — la plus récemment attribuée en
   *    premier. Utile pour le frontend (afficher la plus récente
   *    d'abord) et pour la vérification `some(r => r.roleId === X)`
   *    (peu importe l'ordre, mais cohérent).
   *
   * @param ctx    Contexte tenant
   * @param userId UUID de l'utilisateur
   * @returns Tableau de rows (vide si l'utilisateur n'a aucune
   *          assignation active — `PlatformRoleGuard` traite ce cas
   *          comme « pas d'accès plateforme » → 403)
   */
  async findActiveByUser(
    ctx: TenantContext,
    userId: string,
  ): Promise<PlatformRoleAssignmentsRow[]> {
    return this.query<PlatformRoleAssignmentsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM platform_role_assignments
        WHERE user_id = $1
          AND revoked_at IS NULL
        ORDER BY granted_at DESC`,
      [userId],
    );
  }

  /**
   * Liste paginée avec filtres (admin plateforme).
   *
   * Tri : `granted_at DESC, id DESC` — clé composite stable. Le
   * curseur encode `{grantedAt, id}` en base64url (via
   * `encodeCursor`).
   *
   * Filtres SQL dynamiques (chaque clause est paramétrée, jamais
   * interpolée). Les paramètres sont ajoutés dans l'ordre des `$n`.
   *
   * ⚠️ **`isActive` traduit en `revoked_at IS NULL` / `revoked_at IS
   *    NOT NULL`** — pas de colonne physique `is_active` sur cette
   *    table (l'état est dérivé de `revoked_at`). Le filtre est
   *    appliqué en SQL (index-friendly pour `IS NULL`).
   *
   * @param ctx   Contexte tenant
   * @param query Filtres + pagination (validés par Zod côté controller)
   * @returns `{ rows, nextCursor }` — `nextCursor` null si dernière page
   */
  async list(
    ctx: TenantContext,
    query: ListPlatformRoleAssignmentsQuery,
  ): Promise<{
    rows: PlatformRoleAssignmentsRow[];
    nextCursor: string | null;
  }> {
    const where: string[] = [];
    const params: unknown[] = [];

    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.userId) {
      where.push(`user_id = ${addParam(query.userId)}`);
    }
    if (query.roleId) {
      where.push(`role_id = ${addParam(query.roleId)}`);
    }
    if (query.isActive === true) {
      where.push(`revoked_at IS NULL`);
    } else if (query.isActive === false) {
      where.push(`revoked_at IS NOT NULL`);
    }

    // Pagination keyset (granted_at, id) DESC
    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1); // +1 pour détecter next
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.query<PlatformRoleAssignmentsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM platform_role_assignments
         ${whereSql}
         ORDER BY granted_at DESC, id DESC
         LIMIT ${limitParam}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.grantedAt, id: last.id })
        : null;

    return { rows: pageRows, nextCursor };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE — APPEND-ONLY + RÉVOCATION SÉMANTIQUE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une nouvelle assignation (INSERT pur, jamais d'UPDATE).
   *
   * ⚠️ **RLS** : policy admin plateforme (`platform_role_assignments_write`,
   *    voir migration `0011_row_level_security`). Un appel non-admin
   *    échoue avec `42501 insufficient_privilege` → 403 via le filtre.
   *
   * ⚠️ **PAS de pré-check d'unicité côté repo** — l'index partiel
   *    `platform_role_assignments_active_key` protège contre le doublon
   *    `(user_id, role_id) WHERE revoked_at IS NULL`. Un pré-check
   *    `SELECT` avant l'INSERT créerait un **TOCTOU** : deux requêtes
   *    concurrentes passeraient le check, l'une échouerait à l'INSERT
   *    (23505). Laisser la DB rejeter est atomique et correct.
   *
   * ⚠️ **`reason` ≥ 5 chars** — CHECK DB
   *    `platform_role_assignments_reason_check`. Le repo ne fait aucun
   *    pré-check applicatif (Zod a déjà rejeté en amont via
   *    `CreatePlatformRoleAssignmentSchema` ; la DB confirme en dernier
   *    recours si un appel direct bypass le pipe).
   *
   * ⚠️ **`grantedBy` DOIT être `ctx.userId`** — la responsabilité est
   *    au service. Le repo ne l'impose pas (il prend `input.grantedBy`
   *    tel quel), mais le service ne doit JAMAIS passer autre chose.
   *
   * ⚠️ **`roleId` DOIT être un rôle `scope_kind = 'platform'`** — le
   *    trigger DB `platform_role_assignments_scope` rejette un rôle
   *    org-scoped (SQLSTATE 23514 → 409). Le repo laisse la DB
   *    trancher (le service fait une pré-validation via
   *    `RolesRepository.findById`).
   *
   * ⚠️ **Conflits DB mappés par le filtre global** :
   *    - doublon actif `(userId, roleId)` → 23505 → **409 Conflict**
   *    - `userId` inexistant → 23503 → **400/409**
   *    - `roleId` inexistant → 23503 → **400/409**
   *    - `grantedBy` inexistant → 23503 → **400/409**
   *    - rôle org-scoped → 23514 (trigger) → **409**
   *    - `reason` < 5 chars → 23514 → **409** (mais Zod a déjà rejeté
   *      en 400 si le pipe a été utilisé)
   *
   * @param ctx   Contexte tenant
   * @param input Champs validés par `CreatePlatformRoleAssignmentSchema`
   *              + `grantedBy` ajouté par le service (déduit de
   *              `ctx.userId` — jamais fourni par le client)
   * @returns La ligne créée
   *
   * @throws Error si INSERT sans RETURNING (ne devrait jamais arriver)
   */
  async create(
    ctx: TenantContext,
    input: {
      userId: string;
      roleId: string;
      reason: string;
      grantedBy: string;
    },
  ): Promise<PlatformRoleAssignmentsRow> {
    const row = await this.queryOne<PlatformRoleAssignmentsRow>(
      ctx,
      `INSERT INTO platform_role_assignments (
         user_id, role_id, reason, granted_by
       ) VALUES ($1, $2, $3, $4)
       RETURNING ${SELECT_COLUMNS}`,
      [input.userId, input.roleId, input.reason, input.grantedBy],
    );
    if (!row)
      throw new Error('platform_role_assignments: INSERT sans RETURNING');
    return row;
  }

  /**
   * Révoque une assignation (UPDATE ciblé : `revoked_at`, `revoked_by`).
   *
   * **Contrat** :
   *   - `WHERE id = $1 AND revoked_at IS NULL` — un second `revoke`
   *     sur la même row retourne `null` (idempotent au niveau SQL).
   *   - `revoked_at = now()` — timestamp serveur, jamais client.
   *   - `revoked_by = $2` — UUID de l'admin qui révoque. **DOIT être
   *     `ctx.userId`** — la responsabilité est au service.
   *
   * ⚠️ **`reason` NON persisté dans la ligne** — la table
   *    `platform_role_assignments` n'a **pas** de colonne
   *    `revocation_reason`. Le motif est **journalisé** par le service
   *    dans `audit_events.reason` (action `access.platform_role.revoked`).
   *
   *    **Pourquoi garder `reason` dans la signature ?**
   *      - **Symétrie d'interface** avec `create` — un dev qui lit
   *        les deux méthodes voit immédiatement que le motif est
   *        requis dans les deux sens.
   *      - **Contrat de service** — le service est forcé de penser
   *        au motif (il le valide via `RevokePlatformRoleAssignmentSchema`,
   *        puis l'insère dans `audit_events`) même si le repo ne le
   *        stocke pas.
   *      - **Documentation** — l'absence physique du motif dans la
   *        ligne est contre-intuitive ; la JSDoc du repo explique
   *        pourquoi.
   *
   *    ⚠️ **Ne PAS ajouter une colonne `revocation_reason`** sans
   *    revoir toute la conception : le motif de révocation doit vivre
   *    dans `audit_events` (source de vérité pour les audits RGPD),
   *    pas dans la row métier. Un ajout de colonne créerait deux
   *    sources de vérité divergentes.
   *
   * ⚠️ **Idempotence / retour `null`** — le repo retourne `null` si :
   *    - `id` n'existe pas (row introuvable) ;
   *    - `id` existe mais `revoked_at IS NOT NULL` (déjà révoquée).
   *    Le service distingue les deux cas via un `findById` préalable
   *    (ou retourne le même code selon la politique retenue — typiquement
   *    404 pour introuvable, 409 pour already-revoked).
   *
   * ⚠️ **RLS** : policy admin plateforme (même contrainte que
   *    `create`).
   *
   * @param ctx       Contexte tenant
   * @param id        UUID de l'assignation à révoquer
   * @param revokedBy UUID de l'admin qui révoque (déduit de
   *                  `ctx.userId` par le service)
   * @param reason    Motif de la révocation (≥ 5 chars, ≤ 500 chars,
   *                  validé par Zod dans `RevokePlatformRoleAssignmentSchema`).
   *                  **NON utilisé dans la requête SQL** (voir
   *                  JSDoc ci-dessus) — journalisé par le service
   *                  dans `audit_events`.
   * @returns La ligne révoquée (`revoked_at` + `revoked_by` renseignés),
   *          ou `null` si introuvable ou déjà révoquée
   */
  async revoke(
    ctx: TenantContext,
    id: string,
    revokedBy: string,
    reason: string,
  ): Promise<PlatformRoleAssignmentsRow | null> {
    // `reason` est accepté pour la symétrie d'interface avec `create`
    // et pour forcer le service à penser au motif d'audit. Il N'EST
    // PAS stocké dans la ligne (pas de colonne `revocation_reason` —
    // la traçabilité de la révocation passe par `audit_events.reason`).
    // Le service DOIT l'insérer dans `audit_events` après ce call.
    void reason;

    return this.queryOne<PlatformRoleAssignmentsRow>(
      ctx,
      `UPDATE platform_role_assignments
          SET revoked_at = now(),
              revoked_by = $1
        WHERE id = $2
          AND revoked_at IS NULL
        RETURNING ${SELECT_COLUMNS}`,
      [revokedBy, id],
    );
  }
}
