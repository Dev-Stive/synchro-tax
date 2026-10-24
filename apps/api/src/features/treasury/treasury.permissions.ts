/**
 * Rôle : Catalogue des permissions de treasury. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const TREASURY_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature treasury. */
export const TREASURY_PERMISSIONS = {
  READ: 'treasury.read',
  WRITE: 'treasury.write',
} as const;

export type TreasuryPermission =
  (typeof TREASURY_PERMISSIONS)[keyof typeof TREASURY_PERMISSIONS];
