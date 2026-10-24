'use client';

/**
 * Rôle : Parcours UI du cas d'usage `mfa-enroll`.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_consents, user_sessions, verification_challenges, devices, mfa_factors, mfa_recovery_codes, ussd_sessions
 *
 * À implémenter :
 *   - export function Mfa-enrollFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface MfaEnrollFlowProps {
  children?: ReactNode;
}

/** Composant MfaEnrollFlow — squelette à compléter. */
export function MfaEnrollFlow({ children }: MfaEnrollFlowProps) {
  return <div data-component="mfa-enroll-flow">{children}</div>;
}
