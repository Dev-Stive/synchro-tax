/**
 * Rôle : Catalogue des permissions de payments. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const PAYMENTS_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature payments. */
export const PAYMENTS_PERMISSIONS = {
  READ: 'payments.read',
  WRITE: 'payments.write',
} as const;

export type PaymentsPermission =
  (typeof PAYMENTS_PERMISSIONS)[keyof typeof PAYMENTS_PERMISSIONS];
