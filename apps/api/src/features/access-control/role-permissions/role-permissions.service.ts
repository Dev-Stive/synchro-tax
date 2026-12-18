/**
 * Rôle : Règles métier de `role_permissions` — lecture seule du set de
 * permissions d'un rôle. Aucune requête SQL ici : tout est délégué aux
 * repositories.
 *
 * ⚠️ **Service en LECTURE SEULE** — la seule méthode exposée est
 *    `listByRole`. **AUCUNE écriture** :
 *      - Pas de `create` / `delete` unitaire — la table est un **set**
 *        (PK composite `(role_id, permission_code)`), pas une liste
 *        ordonnée.
 *      - Pas de `setPermissions` non plus — la mutation bulk est
 *        exposée par `RolesService.setPermissions` (via
 *        `RolePermissionsRepository.setPermissions` — CTE atomique
 *        `DELETE + INSERT`). Un `setPermissions` sur
 *        `RolePermissionsService` dupliquerait le contrat et créerait
 *        deux voies de mutation concurrentes.
 *
 * ⚠️ **Pas de mutation HTTP directe** — `GET /v1/access/roles/:roleId/permissions`
 *    est la SEULE route exposée par ce module. Pour modifier le set,
 *    passer par `PUT /v1/access/roles/:id/permissions` (dans
 *    `RolesController`). Ce module est de la **pure lecture**.
 *
 * ⚠️ **`findById` préalable pour le 404** — `RolePermissionsRepository.listByRole`
 *    retourne `[]` dans DEUX cas indistinguables côté repo :
 *      - le rôle existe, mais n'a aucune permission assignée ;
 *      - le rôle n'existe pas (ou hors du périmètre RLS).
 *    Le service désambiguïse en chargeant le rôle via
 *    `RolesRepository.findById` AVANT :
 *      - rôle introuvable → **404 `roles.not_found`** ;
 *      - rôle trouvé + 0 permission → **200 avec `[]`** (état valide
 *        d'un « rôle coquille » — pas une erreur).
 *
 * ⚠️ **Ordre alphabétique garanti par le repo** — `RolePermissionsRepository.listByRole`
 *    utilise `ORDER BY permission_code ASC`. Le service ne re-trie
 *    PAS (contrat délégué au repo — voir JSDoc du DTO
 *    `RolePermissionsResponseDto`). Un test anti-régression vérifie
 *    que l'ordre retourné est celui du repo (pas de `.sort()`
 *    silencieux côté service).
 *
 * ⚠️ **Aucune vérification `is_system`** — la consultation du set de
 *    permissions d'un rôle système est **publique** (tout utilisateur
 *    authentifié peut lire le catalogue des rôles système). Seule la
 *    MUTATION est protégée (par `RolesService.setPermissions` →
 *    `roles.system_role_immutable` si `is_system = TRUE`).
 *
 * Dépend de :
 *   - `./role-permissions.repository.ts` (`listByRole`,
 *     type `RolePermissionsRow`)
 *   - `../roles/roles.repository.ts` (`findById` — pour le 404 sur
 *     rôle inexistant)
 *   - `./role-permissions.dto.ts` (`RolePermissionsResponseDto`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext`)
 *
 * Ressources DB touchées : `roles` (SELECT), `role_permissions`
 *   (SELECT) — via repos.
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 */

import { Injectable, Logger, NotFoundException } from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import type { RolePermissionsResponseDto } from './role-permissions.dto';
import { RolePermissionsRepository } from './role-permissions.repository';
import { RolesRepository } from '../roles/roles.repository';

@Injectable()
export class RolePermissionsService {
  private readonly logger = new Logger(RolePermissionsService.name);

  constructor(
    private readonly rolePermissions: RolePermissionsRepository,
    private readonly roles: RolesRepository,
  ) {}

  /**
   * Retourne toutes les permissions d'un rôle, triées alphabétiquement
   * par `permission_code ASC`.
   *
   * **Séquence** :
   *   1. `RolesRepository.findById` — charge le rôle pour distinguer
   *      « introuvable » (404) de « rôle sans permission » (200 + `[]`).
   *      RLS applique : un rôle custom hors périmètre → null → 404
   *      (pas de fuite d'existence).
   *   2. `RolePermissionsRepository.listByRole` — charge les codes
   *      (`ORDER BY permission_code ASC`, garanti par le repo).
   *   3. Mapping row → DTO (`{ roleId, permissionCodes[] }`).
   *
   * ⚠️ **Aucun tri côté service** — le contrat de tri est porté par
   *    le repo (`ORDER BY`). Le service transmet l'ordre tel quel.
   *    Testé par `role-permissions.service.spec.ts` (voir
   *    `preserves repo order`).
   *
   * ⚠️ **Aucune écriture** — cette méthode est la SEULE exposée par
   *    le service. La mutation bulk passe par
   *    `RolesService.setPermissions` (voir JSDoc en tête de fichier).
   *
   * @param ctx    Contexte tenant (RLS)
   * @param roleId UUID du rôle (système ou custom)
   * @returns `{ roleId, permissionCodes[] }` — `permissionCodes` triés
   *          par le repo (`ASC`). Vide si le rôle existe mais n'a
   *          aucune permission assignée.
   *
   * @throws NotFoundException (404, `roles.not_found`) si le rôle
   *         n'existe pas, ou s'il est hors du périmètre RLS de
   *         l'appelant (rôle custom d'une organisation dont il n'est
   *         pas membre)
   */
  async listByRole(
    ctx: RequestContext,
    roleId: string,
  ): Promise<RolePermissionsResponseDto> {
    // ── 1. Résolution du rôle (404 propre) ───────────────────────────
    const role = await this.roles.findById(ctx, roleId);
    if (!role) throw this.notFound();

    // ── 2. Chargement des permissions (triées par le repo) ───────────
    const rows = await this.rolePermissions.listByRole(ctx, roleId);

    // ── 3. Mapping DTO (ordre préservé, pas de re-tri) ───────────────
    return {
      roleId,
      permissionCodes: rows.map((r) => r.permissionCode),
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Fabrique une `NotFoundException` uniforme pour les 404 de rôle.
   *
   * ⚠️ **Code `roles.not_found`** — identique à celui utilisé par
   *    `RolesService`. Le client voit un seul code d'erreur pour tous
   *    les 404 de rôle, peu importe l'endpoint qui a répondu. C'est
   *    volontaire : la ressource manquante est le RÔLE, pas le
   *    module appelant.
   */
  private notFound(): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Rôle introuvable',
      status: 404,
      detail:
        'Aucun rôle ne correspond à cet identifiant (ou rôle hors du ' +
        'périmètre RLS). Utiliser GET /v1/access/roles pour la liste.',
      code: 'roles.not_found',
    });
  }
}
