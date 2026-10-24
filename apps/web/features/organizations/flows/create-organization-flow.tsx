'use client';

/**
 * Rôle : Parcours UI du cas d'usage `create-organization`.
 *
 * Dépend de :
 *   - apps/web/features/organizations/api/api.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - export function Create-organizationFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import type { ReactNode } from 'react';

export interface CreateOrganizationFlowProps {
  children?: ReactNode;
}

/** Composant CreateOrganizationFlow — squelette à compléter. */
export function CreateOrganizationFlow({ children }: CreateOrganizationFlowProps) {
  return <div data-component="create-organization-flow">{children}</div>;
}
