'use client';

/**
 * Rôle : Sélecteur d'organisation. Charge /v1/me/organizations, filtre selon appartenance active, change le segment [organizationId] de l'URL. Affiche le nom légal + trade_name + badge 'Vérifiée' si verification_status=verified.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : organization_memberships, organizations
 *
 * À implémenter :
 *   - export function OrganizationSwitcher()
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Ne jamais mettre organizationId dans le cookie — dans l'URL uniquement.
 *   - Si < 2 orgs, masquer le sélecteur.
 *
 * Migrations d'origine : 0003_organizations_access
 */
import type { ReactNode } from 'react';

export interface OrganizationSwitcherProps {
  children?: ReactNode;
}

/** Composant OrganizationSwitcher — squelette à compléter. */
export function OrganizationSwitcher({ children }: OrganizationSwitcherProps) {
  return <div data-component="organization-switcher">{children}</div>;
}
