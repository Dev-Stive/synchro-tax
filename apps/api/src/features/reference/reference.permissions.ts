/**
 * Rôle : Catalogue des permissions de reference. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const REFERENCE_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature reference. */
export const REFERENCE_PERMISSIONS = {
  READ: 'reference.read',
  WRITE: 'reference.write',
} as const;

export type ReferencePermission =
  (typeof REFERENCE_PERMISSIONS)[keyof typeof REFERENCE_PERMISSIONS];
