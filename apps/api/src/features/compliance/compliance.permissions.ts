/**
 * Rôle : Catalogue des permissions de compliance. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const COMPLIANCE_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature compliance. */
export const COMPLIANCE_PERMISSIONS = {
  READ: 'compliance.read',
  WRITE: 'compliance.write',
} as const;

export type CompliancePermission =
  (typeof COMPLIANCE_PERMISSIONS)[keyof typeof COMPLIANCE_PERMISSIONS];
