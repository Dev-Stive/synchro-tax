/**
 * Rôle : Catalogue des permissions de access-control. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const ACCESS_CONTROL_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature access-control. */
export const ACCESS_CONTROL_PERMISSIONS = {
  READ: 'access-control.read',
  WRITE: 'access-control.write',
} as const;

export type AccessControlPermission =
  (typeof ACCESS_CONTROL_PERMISSIONS)[keyof typeof ACCESS_CONTROL_PERMISSIONS];
