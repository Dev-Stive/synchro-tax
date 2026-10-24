'use client';

/**
 * Rôle : Parcours UI du cas d'usage `accept-invitation`.
 *
 * Dépend de :
 *   - apps/web/features/organizations/api/api.ts
 *
 * Ressources DB touchées : organizations, organization_identifiers, organization_verifications, fiscal_years, organization_memberships, access_grants, invitations
 *
 * À implémenter :
 *   - export function Accept-invitationFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0003_organizations_access, 0013_cemac_multicountry
 */
import type { ReactNode } from 'react';

export interface AcceptInvitationFlowProps {
  children?: ReactNode;
}

/** Composant AcceptInvitationFlow — squelette à compléter. */
export function AcceptInvitationFlow({ children }: AcceptInvitationFlowProps) {
  return <div data-component="accept-invitation-flow">{children}</div>;
}
