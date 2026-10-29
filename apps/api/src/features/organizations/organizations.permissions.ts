/**
 * Rôle : Catalogue des permissions de la feature `organizations`.
 *
 * ⚠️ Chaque code DOIT exister dans `database/seeds/reference/001_reference_data.sql`
 *    (table `permissions`, section « Permissions », scope `organization`).
 *    **Ne JAMAIS créer une permission ad hoc** — si un nouveau code est
 *    nécessaire, ajouter la ligne correspondante au seed **avant** de
 *    l'utiliser ici.
 *
 * Le guard `PermissionsGuard` lit `v_user_effective_permissions` — la vue
 * filtre déjà les `access_grants` révoqués/expirés/hors-période. Un code
 * absent de la vue = refus 403 + audit `access.denied` (best-effort).
 *
 * Mapping endpoints ↔ permissions (contrôleurs de cette feature) :
 *
 *   | Contrôleur                           | Endpoint                | Permission           |
 *   |--------------------------------------|-------------------------|----------------------|
 *   | `organizations.controller`           | `GET  /:orgId`          | `ORGANIZATION_READ`  |
 *   | `organizations.controller`           | `PATCH /:orgId`         | `ORGANIZATION_UPDATE`|
 *   | `organizations.controller`           | `POST /:orgId/publish`  | `ORGANIZATION_UPDATE`|
 *   | `organization-identifiers.controller`| `GET`                   | `ORGANIZATION_READ`  |
 *   | `organization-identifiers.controller`| `POST/PATCH/DELETE`     | `ORGANIZATION_UPDATE`|
 *   | `organization-verifications.controller`| `GET`                 | `ORGANIZATION_READ`  |
 *   | `organization-verifications.controller`| `POST`                | `ORGANIZATION_UPDATE`|
 *   | `organization-memberships.controller`| `GET`                   | `MEMBERS_READ`       |
 *   | `organization-memberships.controller`| `PATCH/DELETE`          | `MEMBERS_MANAGE`     |
 *   | `access-grants.controller`           | `GET`                   | `MEMBERS_READ`       |
 *   | `access-grants.controller`           | `POST/DELETE`           | `MEMBERS_MANAGE`     |
 *   | `invitations.controller`             | `GET`                   | `MEMBERS_READ`       |
 *   | `invitations.controller`             | `POST/PATCH/DELETE`     | `MEMBERS_MANAGE`     |
 *   | `fiscal-years.controller`            | `GET`                   | `ORGANIZATION_READ`  |
 *   | `fiscal-years.controller`            | `POST` / `POST /close`  | `FISCAL_YEARS_CLOSE` |
 *   | `my-organizations.controller`        | `GET /v1/me/organizations` | ∅ (self-service) |
 *
 * ⚠️ `my-organizations.controller` n'utilise AUCUNE permission — c'est du
 *    self-service (`/v1/me/*`). Voir `PermissionsGuard` : `membershipId`
 *    est null sur ces routes → le guard skip. Ne JAMAIS mettre
 *    `@RequirePermission(...)` sur `/v1/me/*` (bug de contexte org).
 *
 * Dépend de :
 *   - `database/seeds/reference/001_reference_data.sql` (source de vérité)
 *
 * Ressources DB touchées : `permissions`, `role_permissions`, `access_grants`
 *   (via `v_user_effective_permissions` — lecture par le guard uniquement).
 *
 * À implémenter :
 *   - `ORGANIZATIONS_PERMISSIONS` — objet readonly des codes utilisés.
 *   - `OrganizationsPermission` — union type des valeurs.
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *   - Les valeurs sont **littérales** — pas de `concat()`, pas de variable.
 *     Un code dynamique casserait le typage (union discriminée).
 *   - `my-organizations` n'apparaît PAS dans ce catalogue — self-service.
 *
 * Migrations d'origine : 0003_organizations_access
 */

/**
 * Catalogue des permissions de la feature `organizations`.
 *
 * Chaque constante est référencée par les décorateurs `@RequirePermission(...)`
 * des contrôleurs. Les valeurs DOIVENT correspondre à `permissions.code` en
 * base — vérifier via :
 *   ```bash
 *   grep "organization\.\|members\.\|accounting\.close_period" \
 *     database/seeds/reference/001_reference_data.sql
 *   ```
 */
export const ORGANIZATIONS_PERMISSIONS = {
  // ── Profil et paramètres de l'organisation ─────────────────────────
  // Lecture : profile, identifiants, vérifications, exercices fiscaux
  //          (listings)
  ORGANIZATION_READ: 'organization.read',

  // Écriture : profile, branding, identifiants, vérifications,
  //            publication marketplace, exercices fiscaux (open)
  ORGANIZATION_UPDATE: 'organization.update',

  // ── Membres et accès (staff) ───────────────────────────────────────
  // Lecture : memberships, invitations, access_grants
  MEMBERS_READ: 'members.read',

  // Écriture : inviter, révoquer, modifier un membership ou un grant
  MEMBERS_MANAGE: 'members.manage',

  // ── Exercices fiscaux (clôture) ────────────────────────────────────
  // Clôture : opération sensible (immuabilité post-clôture)
  // `accounting.close_period` est sémantiquement la permission la plus
  // proche — la clôture d'un exercice fiscal clôt implicitement toutes
  // les périodes comptables de son intervalle.
  FISCAL_YEARS_CLOSE: 'accounting.close_period',
} as const;

/** Union type des valeurs du catalogue. */
export type OrganizationsPermission =
  (typeof ORGANIZATIONS_PERMISSIONS)[keyof typeof ORGANIZATIONS_PERMISSIONS];
