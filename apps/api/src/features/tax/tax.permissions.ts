/**
 * Rôle : Catalogue des permissions de tax. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const TAX_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature tax. */
export const TAX_PERMISSIONS = {
  READ: 'tax.read',
  WRITE: 'tax.write',
} as const;

export type TaxPermission =
  (typeof TAX_PERMISSIONS)[keyof typeof TAX_PERMISSIONS];
