'use client';

/**
 * Rôle : Parcours UI du cas d'usage `ussd-session`.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_consents, user_sessions, verification_challenges, devices, mfa_factors, mfa_recovery_codes, ussd_sessions
 *
 * À implémenter :
 *   - export function Ussd-sessionFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface UssdSessionFlowProps {
  children?: ReactNode;
}

/** Composant UssdSessionFlow — squelette à compléter. */
export function UssdSessionFlow({ children }: UssdSessionFlowProps) {
  return <div data-component="ussd-session-flow">{children}</div>;
}
