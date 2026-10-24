/**
 * Rôle : Catalogue des permissions de notifications. Les codes DOIVENT exister dans database/seeds/reference/001_reference_data.sql. Ne jamais créer une permission ad hoc hors seed — ajouter la migration de seed correspondante.
 *
 * Ressources DB touchées : permissions, role_permissions
 *
 * À implémenter :
 *   - export const NOTIFICATIONS_PERMISSIONS = { READ: ..., WRITE: ... } as const
 *
 * À respecter :
 *   - Ne jamais créer une permission ad hoc hors seed.
 *
 * Migrations d'origine : 0003_organizations_access
 */
/** Catalogue des permissions de la feature notifications. */
export const NOTIFICATIONS_PERMISSIONS = {
  READ: 'notifications.read',
  WRITE: 'notifications.write',
} as const;

export type NotificationsPermission =
  (typeof NOTIFICATIONS_PERMISSIONS)[keyof typeof NOTIFICATIONS_PERMISSIONS];
