/**
 * Rôle : Catalogue des permissions de app-platform. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const APP_PLATFORM_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature app-platform. */
export const APP_PLATFORM_PERMISSIONS = {
  READ: 'app-platform.read',
  WRITE: 'app-platform.write',
} as const;

export type AppPlatformPermission =
  (typeof APP_PLATFORM_PERMISSIONS)[keyof typeof APP_PLATFORM_PERMISSIONS];
