/**
 * Rôle : Catalogue des permissions de ledger. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const LEDGER_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature ledger. */
export const LEDGER_PERMISSIONS = {
  READ: 'ledger.read',
  WRITE: 'ledger.write',
} as const;

export type LedgerPermission =
  (typeof LEDGER_PERMISSIONS)[keyof typeof LEDGER_PERMISSIONS];
