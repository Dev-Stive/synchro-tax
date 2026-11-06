/**
 * Rôle : Règles métier de `roles` — CRUD du catalogue de rôles et
 * gestion des permissions d'un rôle (bulk set sur `role_permissions`).
 * Aucune requête SQL ici : tout est délégué à `RolesRepository` +
 * `RolePermissionsRepository`.
 *
 * ⚠️ **Table à deux natures** :
 *    - **Système** (`is_system = TRUE`, `organizationId = NULL`) — modèles
 *      GUC seedés (9 rôles). **Immuables** : `update`, `delete` et
 *      `setPermissions` rejettent avec **409 `roles.system_role_immutable`**.
 *    - **Custom** (`is_system = FALSE`, `organizationId` non null) —
 *      propres à une organisation. Renommables, supprimables et leur
 *      set de permissions est mutable.
 *
 * ⚠️ **`PermissionsGuard` est no-op sur ce module** — le path
 *    `/v1/access/roles/*` ne porte pas `:organizationId`, donc
 *    `ctx.membershipId = null`. L'enforcement réel côté contrôleur est
 *    `PlatformRoleGuard` (local `@UseGuards`). Le service fait la
 *    vérification métier `is_system` (indépendante du guard).
 *
 * ⚠️ **`create` — pas de pré-check de collision** — l'unicité
 *    `(code, COALESCE(organization_id, '000…'))` est garantie par
 *    l'index partiel `roles_code_key`. Un doublon → SQLSTATE 23505 →
 *    **409** via le filtre global.
 *
 * ⚠️ **`update` / `delete` / `setPermissions` — pré-check `is_system`** :
 *    on charge la row AVANT l'opération pour distinguer « rôle système
 *    immuable » (409) de « rôle introuvable » (404). C'est la
 *    **seule** vérification métier qui n'est pas déléguée à la DB
 *    (pas de trigger, pas de CHECK pour `is_system`, puisque les rôles
 *    système n'ont pas besoin d'être modifiés — c'est un invariant de
 *    seed).
 *
 * ⚠️ **`delete` — FK bloquante** — si le rôle est référencé par un
 *    `access_grant`, une `invitation` ou un `platform_role_assignment`,
 *    le DELETE échoue en SQLSTATE 23503 → **409** via le filtre. Le
 *    service ne fait pas de pré-check applicatif (la DB est la source
 *    de vérité).
 *
 * ⚠️ **`setPermissions` — remplace tout** — pas de mutation granulaire.
 *    Le repo `RolePermissionsRepository.setPermissions` fait un
 *    DELETE + INSERT atomique (CTE). Le service pré-check `is_system`
 *    puis délègue. Un code inconnu dans `permissionCodes` → SQLSTATE
 *    23503 (FK `role_permissions.permission_code`) → **400/409** via
 *    le filtre.
 *
 * Dépend de :
 *   - `./roles.repository.ts` (`findById`, `findByCode`, `list`,
 *     `listSystem`, `listCustom`, `create`, `update`, `delete`,
 *     type `RolesRow`)
 *   - `../role-permissions/role-permissions.repository.ts`
 *     (`setPermissions`)
 *   - `./roles.dto.ts` (`RoleResponse`, `ListRolesResponseDto`,
 *     `ListRolesQuery`, `CreateRoleDto`, `UpdateRoleDto`,
 *     `SetRolePermissionsDto`, `SetRolePermissionsResponse`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *
 * Ressources DB touchées : `roles`, `role_permissions` (via repos).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 *   - `001_reference_data` (seed — 9 rôles système)
 */

import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { RolePermissionsRepository } from '../role-permissions/role-permissions.repository';
import type {
  CreateRoleDto,
  ListRolesQuery,
  ListRolesResponseDto,
  RoleResponse,
  SetRolePermissionsDto,
  SetRolePermissionsResponse,
  UpdateRoleDto,
} from './roles.dto';
import { RolesRepository, type RolesRow } from './roles.repository';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly repo: RolesRepository,
    private readonly rolePermissions: RolePermissionsRepository,
  ) {}

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Retourne un rôle par son UUID (PK).
   *
   * @param ctx Contexte tenant
   * @param id  UUID du rôle
   * @returns Le DTO complet
   *
   * @throws NotFoundException (404, `roles.not_found`) si introuvable
   *         ou hors du périmètre RLS
   */
  async findById(ctx: RequestContext, id: string): Promise<RoleResponse> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  /**
   * Retourne un rôle par son `code` dans un contexte donné.
   *
   * **Deux modes** :
   *   - `organizationId` absent → cherche le **rôle système**
   *     (`organization_id IS NULL`) ;
   *   - `organizationId` fourni → cherche un **rôle custom** propre à
   *     l'org (`organization_id = X`).
   *
   * ⚠️ **`org_owner` avec `organizationId` fourni → 404** — le code
   *    `org_owner` n'existe qu'en système, la collision d'index interdit
   *    un custom de ce code. Comportement attendu.
   *
   * @throws NotFoundException (404) si introuvable
   */
  async findByCode(
    ctx: RequestContext,
    code: string,
    organizationId?: string | null,
  ): Promise<RoleResponse> {
    const row = await this.repo.findByCode(ctx, code, organizationId);
    if (!row) throw this.notFound();
    return this.toResponse(row);
  }

  /**
   * Liste paginée avec filtres. Jamais de throw — une page vide est
   * un résultat valide.
   */
  async list(
    ctx: RequestContext,
    query: ListRolesQuery,
  ): Promise<ListRolesResponseDto> {
    const { rows, nextCursor } = await this.repo.list(ctx, query);
    return {
      items: rows.map((r) => this.toResponse(r)),
      nextCursor,
    };
  }

  /**
   * Liste **tous les rôles système** (modèles GUC disponibles pour
   * toutes les orgs). Pas de pagination — 9 seedés, jamais plus de
   * quelques dizaines.
   */
  async listSystem(ctx: RequestContext): Promise<RoleResponse[]> {
    const rows = await this.repo.listSystem(ctx);
    return rows.map((r) => this.toResponse(r));
  }

  /**
   * Liste **tous les rôles custom** d'une organisation. Pas de
   * pagination — une org a typiquement < 20 rôles custom.
   */
  async listCustom(
    ctx: RequestContext,
    organizationId: string,
  ): Promise<RoleResponse[]> {
    const rows = await this.repo.listCustom(ctx, organizationId);
    return rows.map((r) => this.toResponse(r));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE (admin plateforme — via PlatformRoleGuard au contrôleur)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée un nouveau rôle (système ou custom).
   *
   * ⚠️ **Aucun pré-check applicatif de collision** — l'index partiel
   *    `roles_code_key` protège contre les doublons
   *    `(code, COALESCE(orgId, '000…'))`. Un doublon → SQLSTATE 23505
   *    → 409 via le filtre.
   *
   * ⚠️ **Contraintes DB enforce-side** (rejetées par le `.superRefine()`
   *    de `CreateRoleSchema` en amont — 400 explicite) :
   *      - `roles_custom_needs_organization`
   *      - `roles_platform_has_no_organization`
   *
   * @param ctx   Contexte tenant
   * @param input Champs validés par `CreateRoleSchema`
   * @returns Le DTO créé
   *
   * @throws ConflictException (409) si `code` existe déjà pour le scope
   *         (système global, ou org si custom)
   * @throws ForbiddenException (403) si la RLS rejette l'INSERT
   *         (appelant non-admin plateforme)
   */
  async create(
    ctx: RequestContext,
    input: CreateRoleDto,
  ): Promise<RoleResponse> {
    const row = await this.repo.create(ctx, input);
    this.logger.log(
      `Rôle créé (id=${row.id}, code=${row.code}, ` +
        `scope=${row.scopeKind}, system=${row.isSystem}, ` +
        `org=${row.organizationId ?? 'null'}, by=${ctx.userId})`,
    );
    return this.toResponse(row);
  }

  /**
   * Met à jour le `label` d'un rôle (seul champ modifiable).
   *
   * ⚠️ **Rôles système refusés (409)** — `is_system = TRUE` est un
   *    invariant de seed, non modifiable via l'API. Le check est fait
   *    AVANT le repo (le repo n'a pas de trigger pour ça).
   *
   * ⚠️ **Body vide accepté** — si aucun champ, le repo retourne
   *    l'état courant (PATCH idempotent).
   *
   * @throws NotFoundException (404) si introuvable
   * @throws ConflictException (409, `roles.system_role_immutable`) si
   *         `is_system = TRUE`
   */
  async update(
    ctx: RequestContext,
    id: string,
    dto: UpdateRoleDto,
  ): Promise<RoleResponse> {
    const existing = await this.repo.findById(ctx, id);
    if (!existing) throw this.notFound();
    if (existing.isSystem) {
      throw this.systemRoleImmutable('modifier');
    }
    const row = await this.repo.update(ctx, id, dto);
    if (!row) throw this.notFound();
    this.logger.log(`Rôle ${id} mis à jour (by=${ctx.userId})`);
    return this.toResponse(row);
  }

  /**
   * Supprime définitivement un rôle custom (hard DELETE).
   *
   * ⚠️ **Rôles système refusés (409)** — check applicatif avant le
   *    repo.
   *
   * ⚠️ **FK bloquante** — si le rôle est référencé par un
   *    `access_grant`, une `invitation` pending, ou un
   *    `platform_role_assignment`, le DELETE échoue en SQLSTATE 23503
   *    → 409 via le filtre. Aucune alternative (pas de soft-disable).
   *
   * @throws NotFoundException (404) si introuvable
   * @throws ConflictException (409) si `is_system = TRUE` ou si
   *         référencé par une autre table
   */
  async delete(ctx: RequestContext, id: string): Promise<void> {
    const existing = await this.repo.findById(ctx, id);
    if (!existing) throw this.notFound();
    if (existing.isSystem) {
      throw this.systemRoleImmutable('supprimer');
    }
    const deleted = await this.repo.delete(ctx, id);
    if (!deleted) throw this.notFound();
    this.logger.log(`Rôle ${id} supprimé (by=${ctx.userId})`);
  }

  /**
   * Remplace **atomiquement** la liste complète des permissions d'un
   * rôle (`role_permissions` : DELETE + INSERT dans une transaction
   * CTE unique).
   *
   * ⚠️ **Rôles système refusés (409)** — un rôle GUC ne peut pas voir
   *    ses permissions modifiées via l'API (elles sont seedées par
   *    migration).
   *
   * ⚠️ **Idempotent** — renvoyer la même liste 2 fois produit le même
   *    état (les permissions sont un `set`).
   *
   * ⚠️ **Tableau vide accepté** — dépouille le rôle de toutes ses
   *    permissions (rôle « coquille »).
   *
   * ⚠️ **Codes inconnus** — si un `permissionCode` n'existe pas dans
   *    `permissions.code`, la FK échoue en SQLSTATE 23503 → 400/409
   *    via le filtre. Pas de pré-check applicatif (Zod valide le
   *    format, la DB valide l'existence).
   *
   * @param ctx  Contexte tenant
   * @param id   UUID du rôle
   * @param dto  Liste complète des codes à assigner (validée par
   *             `SetRolePermissionsSchema`)
   * @returns `{ roleId, permissionCodes[] }` — les codes effectivement
   *          insérés, triés alphabétiquement
   *
   * @throws NotFoundException (404) si le rôle est introuvable
   * @throws ConflictException (409, `roles.system_role_immutable`) si
   *         `is_system = TRUE`
   * @throws BadRequestException (400) si un `permissionCode` n'existe
   *         pas dans le catalogue (SQLSTATE 23503)
   */
  async setPermissions(
    ctx: RequestContext,
    id: string,
    dto: SetRolePermissionsDto,
  ): Promise<SetRolePermissionsResponse> {
    const existing = await this.repo.findById(ctx, id);
    if (!existing) throw this.notFound();
    if (existing.isSystem) {
      throw this.systemRoleImmutable('modifier les permissions');
    }
    const codes = await this.rolePermissions.setPermissions(
      ctx,
      id,
      dto.permissionCodes,
    );
    this.logger.log(
      `Permissions du rôle ${id} remplacées (${codes.length} codes, ` +
        `by=${ctx.userId})`,
    );
    return { roleId: id, permissionCodes: codes };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Fabrique une `NotFoundException` uniforme.
   */
  private notFound(): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Rôle introuvable',
      status: 404,
      detail:
        'Aucun rôle ne correspond à cet identifiant. Utiliser GET ' +
        '/v1/access/roles pour la liste paginée.',
      code: 'roles.not_found',
    });
  }

  /**
   * Fabrique une `ConflictException` pour les rôles système immuables.
   *
   * @param action Verbe utilisé dans le message (« modifier »,
   *               « supprimer », « modifier les permissions »)
   */
  private systemRoleImmutable(action: string): ConflictException {
    return new ConflictException({
      type: 'https://guc.cm/errors/conflict',
      title: 'Rôle système immuable',
      status: 409,
      detail:
        `Impossible de ${action} un rôle système (fourni par GUC, ` +
        `seedé par migration). Seuls les rôles custom peuvent être ` +
        `modifiés via l’API.`,
      code: 'roles.system_role_immutable',
    });
  }

  /**
   * Mapping exhaustif `RolesRow → RoleResponse` avec conversion de
   * `createdAt` (Date → ISO 8601).
   */
  private toResponse(row: RolesRow): RoleResponse {
    return {
      id: row.id,
      code: row.code,
      label: row.label,
      scopeKind: row.scopeKind,
      organizationId: row.organizationId,
      isSystem: row.isSystem,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
