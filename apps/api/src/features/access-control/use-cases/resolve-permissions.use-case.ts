/**
 * Rôle : Cas d'usage « résoudre les permissions effectives d'un
 * utilisateur » — lit la vue PostgreSQL `v_user_effective_permissions`
 * (source de vérité unique), avec **fallback plateforme** si la
 * requête org-scoped retourne un set vide.
 *
 * ⚠️ **Source de vérité = la VUE, pas l'application** — la vue
 *    `v_user_effective_permissions` consolide :
 *      - `access_grants` actifs (via `organization_memberships`
 *        actifs, `roles` org-scoped, `role_permissions`) ;
 *      - filtre déjà : grants révoqués (`revoked_at`), grants hors
 *        période (`period_from`/`period_to`), grants expirés
 *        (`valid_until`), memberships `suspended`/`revoked`.
 *    Le use-case **NE RECONSTRUIT PAS** ces permissions côté
 *    application — il interroge la vue. Toute correction de logique
 *    (ex. « un grant expiré ne compte plus ») se fait dans la
 *    migration DB, pas ici.
 *
 * ⚠️ **Fallback plateforme — conditionnel et documenté** :
 *    Si `organizationId` est fourni ET que le set org-scoped est vide,
 *    le use-case tente une **seconde requête** :
 *
 *    ```sql
 *    SELECT DISTINCT p.code
 *      FROM platform_role_assignments pra
 *      JOIN role_permissions rp ON rp.role_id = pra.role_id
 *      JOIN permissions p ON p.code = rp.permission_code
 *     WHERE pra.user_id = $1
 *       AND pra.revoked_at IS NULL
 *       AND p.scope_kind = 'platform'
 *    ```
 *
 *    **Rationnelle** : un admin plateforme qui consulte une route
 *    org-scoped (`GET /v1/organizations/:orgId/...`) peut ne pas avoir
 *    d'`access_grant` org-scoped (il n'est pas membre actif de l'org).
 *    Sans ce fallback, il recevrait un 403 inexplicable alors que son
 *    rôle plateforme devrait lui permettre de lire/auditer.
 *
 *    ⚠️ **Le fallback ne s'active QUE si le set org est vide.** Si
 *    l'utilisateur a au moins une permission org (même une seule), le
 *    set org est retourné tel quel, sans union avec le set plateforme.
 *    C'est volontaire : un admin d'org qui a `organization.read` ne
 *    devient PAS admin plateforme « par le fait ». Le fallback est un
 *    **safety net pour les cas dégénérés** (admin plateforme pas
 *    encore membre, org pas encore créée), pas une fusion.
 *
 * ⚠️ **Pas de cache — le guard a son propre chemin inline** :
 *    Ce use-case n'est PAS utilisé par `PermissionsGuard` (qui garde
 *    sa query inline dans `CommonModule` pour éviter un cycle de
 *    dépendances modules). Il est destiné à :
 *      - futurs endpoints `GET /v1/me/permissions` ;
 *      - vérifications programmatiques dans les use-cases métier
 *        (`if (!(await resolve.execute(ctx, input)).has('x')) throw…`) ;
 *      - tests d'intégration (assertions « l'utilisateur X a
 *        effectivement la permission Y après une mutation »).
 *
 *    **Optimisation optionnelle (non implémentée)** : un cache Redis
 *    avec TTL court (30–60s) accélérerait les vérifications massives,
 *    au prix d'une invalidation à gérer (sur grant create/revoke).
 *    Hors périmètre Vague 4.
 *
 * ⚠️ **`periodFrom` / `periodTo` (optionnels)** — filtrent les
 *    permissions par période de données accessibles. Suppose que la
 *    vue expose `period_from` / `period_to` (colonnes dérivées de
 *    `access_grants`). Si absentes côté vue, le filtre échouera à
 *    l'exécution — dans ce cas retirer les bornes (le contrat de la
 *    vue doit être revu).
 *
 * ⚠️ **`organizationId = null` → Set vide** — le use-case n'a pas
 *    de contexte org pour résoudre. Aucun fallback plateforme n'est
 *    tenté (contrairement au cas `organizationId` non-null). Pour une
 *    résolution « plateforme pure », utiliser directement
 *    `PlatformRoleAssignmentsRepository.findActiveByUser` +
 *    `RolePermissionsRepository.listByRoleIds` (hors périmètre ce
 *    use-case).
 *
 * Dépend de :
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext`,
 *     `TenantContextRunner`)
 *
 * Ressources DB touchées :
 *   - `v_user_effective_permissions` (SELECT)
 *   - `platform_role_assignments` (SELECT, via fallback)
 *   - `role_permissions` (SELECT, via fallback)
 *   - `permissions` (SELECT, via fallback)
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 *   - `0015_integration_routing` (pour la vue)
 */

import { Injectable, Logger } from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';

/**
 * Entrée du use-case. Le `userId` peut être différent du `ctx.userId`
 * (cas admin qui vérifie les permissions d'un tiers) — la RLS du
 * runner s'applique selon le contexte appelant, et le filtre `WHERE
 * user_id = $1` détermine les lignes retournées.
 */
export interface ResolvePermissionsInput {
  /** UUID de l'utilisateur cible (celui dont on résout les permissions). */
  userId: string;
  /**
   * UUID de l'organisation cible. `null` = pas de contexte org
   * (retourne un Set vide — voir JSDoc en tête de fichier).
   */
  organizationId: string | null;
  /**
   * Date de début de la période de données (YYYY-MM-DD).
   * Optionnel — si non fourni, pas de filtre bas.
   */
  periodFrom?: string;
  /**
   * Date de fin de la période de données (YYYY-MM-DD).
   * Optionnel — si non fourni, pas de filtre haut.
   */
  periodTo?: string;
}

/**
 * Row typée d'une permission résolue — la vue ne retourne que le code
 * (la consolidation a déjà eu lieu en amont).
 */
interface PermissionCodeRow {
  permission_code: string;
}

@Injectable()
export class ResolvePermissionsUseCase {
  private readonly logger = new Logger(ResolvePermissionsUseCase.name);

  constructor(private readonly runner: TenantContextRunner) {}

  /**
   * Résout les permissions effectives d'un utilisateur dans une
   * organisation (avec fallback plateforme si vide).
   *
   * @param ctx   Contexte tenant (RLS appliquée par le runner)
   * @param input Cible de la résolution (`userId`, `organizationId?`,
   *              `periodFrom?`, `periodTo?`)
   * @returns Set des codes de permission effectifs. **Jamais `null`** —
   *          vide si aucune permission trouvée (ni org, ni plateforme).
   */
  async execute(
    ctx: TenantContext,
    input: ResolvePermissionsInput,
  ): Promise<Set<string>> {
    // ── 1. Sans contexte org, retour vide ────────────────────────────
    if (input.organizationId === null) {
      this.logger.debug(
        `resolve-permissions : organizationId null pour user=${input.userId} → Set vide`,
      );
      return new Set();
    }

    // ── 2. Query org-scoped via la vue ──────────────────────────────
    const orgPermissions = await this.queryOrgPermissions(ctx, input);
    if (orgPermissions.size > 0) {
      this.logger.debug(
        `resolve-permissions : ${orgPermissions.size} permission(s) ` +
          `org-scoped pour user=${input.userId} org=${input.organizationId}`,
      );
      return orgPermissions;
    }

    // ── 3. Fallback plateforme (set org vide) ───────────────────────
    const platformPermissions = await this.queryPlatformPermissions(
      ctx,
      input.userId,
    );
    this.logger.debug(
      `resolve-permissions : fallback plateforme pour user=${input.userId} ` +
        `→ ${platformPermissions.size} permission(s)`,
    );
    return platformPermissions;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Query `v_user_effective_permissions` filtrée par user + org
   * (+ période optionnelle).
   *
   * Les `periodFrom`/`periodTo` sont injectés en paramètres `$3`/`$4`
   * **uniquement s'ils sont fournis** — sinon la clause est omise
   * (pas de `IS NULL OR` dynamique inutile).
   *
   * @param ctx   Contexte tenant
   * @param input Cible (userId + organizationId + période)
   * @returns Set des codes de permission org-scoped
   */
  private async queryOrgPermissions(
    ctx: TenantContext,
    input: ResolvePermissionsInput,
  ): Promise<Set<string>> {
    const params: unknown[] = [input.userId, input.organizationId];
    const periodClauses: string[] = [];

    if (input.periodFrom !== undefined) {
      params.push(input.periodFrom);
      periodClauses.push(
        `(period_from IS NULL OR period_from <= $${params.length}::date)`,
      );
    }
    if (input.periodTo !== undefined) {
      params.push(input.periodTo);
      periodClauses.push(
        `(period_to IS NULL OR period_to >= $${params.length}::date)`,
      );
    }

    const periodSql =
      periodClauses.length > 0 ? ` AND ${periodClauses.join(' AND ')}` : '';

    const rows = await this.runner.run(
      { userId: ctx.userId, organizationIds: ctx.organizationIds },
      async (q) => {
        const { rows: data } = await q.query<PermissionCodeRow>(
          `SELECT DISTINCT permission_code
             FROM v_user_effective_permissions
            WHERE user_id = $1
              AND organization_id = $2
              ${periodSql}`,
          params,
        );
        return data;
      },
    );
    return new Set(rows.map((r) => r.permission_code));
  }

  /**
   * Query platform permissions via `platform_role_assignments` +
   * `role_permissions` + `permissions` (fallback quand org vide).
   *
   * ⚠️ **Filtre `scope_kind = 'platform'`** — même si le trigger
   *    `platform_role_assignments_scope` empêche normalement qu'un
   *    rôle org-scoped soit dans `platform_role_assignments`, on
   *    ajoute la condition par défense en profondeur : une permission
   *    `organization.read` mal assignée à un rôle plateforme ne sera
   *    pas remontée par ce fallback.
   *
   * ⚠️ **`revoked_at IS NULL`** — seule la dernière assignation
   *    active par rôle compte. Un user avec 2 assignations actives
   *    (rôles différents) aura l'union des permissions des 2 rôles.
   *
   * @param ctx    Contexte tenant
   * @param userId UUID de l'utilisateur
   * @returns Set des codes de permission `scope_kind = 'platform'`
   */
  private async queryPlatformPermissions(
    ctx: TenantContext,
    userId: string,
  ): Promise<Set<string>> {
    const rows = await this.runner.run(
      { userId: ctx.userId, organizationIds: ctx.organizationIds },
      async (q) => {
        const { rows: data } = await q.query<PermissionCodeRow>(
          `SELECT DISTINCT p.code AS permission_code
             FROM platform_role_assignments pra
             JOIN role_permissions rp ON rp.role_id = pra.role_id
             JOIN permissions p      ON p.code = rp.permission_code
            WHERE pra.user_id = $1
              AND pra.revoked_at IS NULL
              AND p.scope_kind = 'platform'`,
          [userId],
        );
        return data;
      },
    );
    return new Set(rows.map((r) => r.permission_code));
  }
}
