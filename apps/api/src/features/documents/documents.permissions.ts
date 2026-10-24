/**
 * Rôle : Catalogue des permissions de documents. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const DOCUMENTS_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature documents. */
export const DOCUMENTS_PERMISSIONS = {
  READ: 'documents.read',
  WRITE: 'documents.write',
} as const;

export type DocumentsPermission =
  (typeof DOCUMENTS_PERMISSIONS)[keyof typeof DOCUMENTS_PERMISSIONS];
