'use client';

/**
 * Rôle : Parcours UI du cas d'usage `open-close-fiscal-year`.
 *
 * Dépend de :
 *   - apps/web/features/organizations/api/api.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - export function Open-close-fiscal-yearFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import type { ReactNode } from 'react';

export interface OpenCloseFiscalYearFlowProps {
  children?: ReactNode;
}

/** Composant OpenCloseFiscalYearFlow — squelette à compléter. */
export function OpenCloseFiscalYearFlow({ children }: OpenCloseFiscalYearFlowProps) {
  return <div data-component="open-close-fiscal-year-flow">{children}</div>;
}
