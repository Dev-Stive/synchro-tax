/**
 * Rôle : Classes OpenAPI des réponses HTTP exposées pour la table de
 * jointure `role_permissions` (association rôle ↔ permission).
 *
 * ⚠️ **Table de jointure PURE** — 2 colonnes seulement
 *    (`role_id`, `permission_code`), PK composite, AUCUNE colonne
 *    `id`, `created_at`, `updated_at` ni `row_version`. Toutes les
 *    mutations (ajout / remplacement / suppression) passent
 *    **exclusivement** par `PUT /v1/access/roles/:id/permissions`
 *    (`SetRolePermissionsSchema` dans `roles/roles.dto.ts`).
 *
 * ⚠️ **PAS de schéma Zod ici** — il n'y a aucun body à valider pour
 *    ce module :
 *      - `GET /v1/access/roles/:roleId/permissions` n'a pas de body
 *        (juste un path param UUID) ;
 *      - la mutation passe par `roles/roles.dto.ts`
 *        (`SetRolePermissionsSchema`, `.strict()`, array de codes
 *        regex-validés, max 200).
 *    Dupliquer la validation ici créerait deux sources de vérité.
 *
 * ⚠️ **Aucun `POST`/`PATCH`/`DELETE` direct** — ce module est
 *    **lecture seule en HTTP**. La mutation est **bulk et atomique**
 *    (DELETE + INSERT dans une transaction CTE unique), exposée au
 *    niveau `roles` — pas au niveau `role-permissions`. Voir la JSDoc
 *    du repository pour le détail du contrat transactionnel.
 *
 * ⚠️ **RLS de `role_permissions`** (migration `0011_row_level_security`) :
 *    - SELECT : un utilisateur peut lire les permissions des rôles
 *      auxquels il a accès (rôles système + rôles custom de ses
 *      organisations).
 *    - INSERT/DELETE : policies qui délèguent à `roles` (si l'utilisateur
 *      peut modifier le rôle, il peut modifier ses permissions). Le
 *      contrôle d'accès précis est fait au niveau contrôleur via
 *      `PermissionsGuard` + `@RequirePermission('members.manage')` ou
 *      `PlatformRoleGuard` (selon `is_system` du rôle).
 *
 * ⚠️ **Contrainte FK `permission_code`** — chaque code doit exister
 *    dans `permissions.code` (`role_permissions_permission_code_fkey`,
 *    NO ACTION). Un `setPermissions` avec un code inexistant échoue
 *    en SQLSTATE 23503 → **400/409** via le filtre global (le
 *    repository ne fait aucun pré-check applicatif — la DB est la
 *    source de vérité).
 *
 * ⚠️ **`RolePermissionsResponseDto` est volontairement identique en
 *    forme à `SetRolePermissionsResponse`** (dans `roles.dto.ts`) —
 *    la lecture et l'écriture retournent le **même contrat** :
 *    `{ roleId, permissionCodes: string[] }`. C'est intentionnel :
 *    le frontend peut traiter la réponse du GET et du PUT avec le
 *    même code, et la réponse du PUT sert d'état « après mutation »
 *    vérifiable contre un GET ultérieur.
 *
 * Dépend de :
 *   - `@nestjs/swagger` (ApiProperty — OpenAPI uniquement)
 *   - AUCUN Zod (pas de body à valider)
 *   - AUCUN class-validator (pas de body à valider)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * Migrations d'origine :
 *   - `0003_organizations_access`
 *   - `0011_row_level_security`
 *   - `001_reference_data` (seed — relations role_permissions)
 */

import { ApiProperty } from '@nestjs/swagger';

// ══════════════════════════════════════════════════════════════════════════════
// CLASSES OPENAPI — RÉPONSES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse unitaire d'une association rôle ↔ permission.
 *
 * ⚠️ **Ce DTO n'est PAS exposé par un endpoint HTTP individuel** — la
 *    table est un ensemble (`set`). Il est fourni comme **référence de
 *    contrat** pour les use-cases internes (`ResolvePermissionsUseCase`)
 *    et pour les SDK clients générés depuis l'OpenAPI.
 *
 * Pour un endpoint HTTP, le format utilisé est
 * `RolePermissionsResponseDto` (`{ roleId, permissionCodes[] }`),
 * plus compact et sans redondance de `roleId`.
 */
export class RolePermissionResponse {
  @ApiProperty({
    description: 'UUID du rôle portant la permission (FK `roles.id`).',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  roleId!: string;

  @ApiProperty({
    description:
      'Code de la permission (format `domaine.verbe`, FK ' +
      '`permissions.code`).',
    pattern: '^[a-z_]+\\.[a-z_]+$',
    example: 'organization.read',
  })
  permissionCode!: string;
}

/**
 * Réponse de `GET /v1/access/roles/:roleId/permissions`.
 *
 * Format **compact** : le `roleId` n'apparaît qu'une fois (dans
 * l'enveloppe), pas dans chaque entrée. La liste `permissionCodes`
 * contient les codes **triés alphabétiquement** (contrat garanti par
 * le repository — voir `RolesPermissionsRepository.listByRole`).
 *
 * ⚠️ **Aucune pagination** — un rôle porte au maximum 36 permissions
 *    (le catalogue entier de la seed). La liste complète tient dans
 *    un payload de quelques kilo-octets.
 *
 * ⚠️ **Tableau vide accepté** — un rôle « coquille » sans aucune
 *    permission retourne `{ roleId, permissionCodes: [] }` avec
 *    statut **200 OK** (pas 404 — le rôle existe, il n'a simplement
 *    aucune permission associée).
 *
 * ⚠️ **Contrat identique à `SetRolePermissionsResponse`** — la
 *    réponse du `GET` et celle du `PUT` partagent la même forme, ce
 *    qui permet au frontend de traiter les deux avec le même code :
 *
 *    ```typescript
 *    // GET → état actuel
 *    const { roleId, permissionCodes } = await api.getRolePermissions(id);
 *
 *    // PUT → nouvel état (à comparer avec le GET après mutation)
 *    const updated = await api.setRolePermissions(id, { permissionCodes: [...] });
 *    // updated = { roleId, permissionCodes } — même forme que GET
 *    ```
 */
export class RolePermissionsResponseDto {
  @ApiProperty({
    description: 'UUID du rôle dont les permissions sont listées.',
    format: 'uuid',
    example: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  })
  roleId!: string;

  @ApiProperty({
    description:
      'Codes de permission assignés au rôle, **triés ' +
      'alphabétiquement**. Tableau vide si le rôle ne porte aucune ' +
      'permission (rôle « coquille » — pas d’erreur, juste vide).',
    type: [String],
    example: ['accounting.read', 'members.manage', 'organization.read'],
  })
  permissionCodes!: string[];
}
