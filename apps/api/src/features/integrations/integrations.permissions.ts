/**
 * Rôle : codes de permissions déjà définis par le seed pour les intégrations.
 *
 * Le référentiel global et les ressources plateforme utilisent
 * `platform.manage_integrations`; les futures ressources appartenant à une
 * organisation utiliseront `integrations.manage`. Ces constantes reflètent
 * le catalogue existant et ne créent aucune permission.
 *
 * Ressources DB concernées : `permissions`, `role_permissions`.
 * Migration de référence : `0003_organizations_access`.
 */
export const INTEGRATIONS_PERMISSIONS = {
  PLATFORM_MANAGE: 'platform.manage_integrations',
  ORGANIZATION_MANAGE: 'integrations.manage',
} as const;

/** Union des permissions d’intégration déjà déclarées dans le référentiel. */
export type IntegrationsPermission =
  (typeof INTEGRATIONS_PERMISSIONS)[keyof typeof INTEGRATIONS_PERMISSIONS];
