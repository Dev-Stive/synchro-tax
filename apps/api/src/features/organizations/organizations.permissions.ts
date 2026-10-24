/**
 * Rôle : Catalogue des permissions de organizations. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const ORGANIZATIONS_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature organizations. */
export const ORGANIZATIONS_PERMISSIONS = {
  READ: 'organizations.read',
  WRITE: 'organizations.write',
} as const;

export type OrganizationsPermission =
  (typeof ORGANIZATIONS_PERMISSIONS)[keyof typeof ORGANIZATIONS_PERMISSIONS];
