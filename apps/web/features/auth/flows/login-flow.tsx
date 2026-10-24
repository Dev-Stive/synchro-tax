'use client';

/**
 * Rôle : Parcours UI du cas d'usage `login`.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_consents, user_sessions, verification_challenges, devices, mfa_factors, mfa_recovery_codes, ussd_sessions
 *
 * À implémenter :
 *   - export function LoginFlow()
 *
 * À respecter :
 *   - États chargement/succès/vide/erreur/refus gérés.
 *   - Navigation clavier et libellés accessibles.
 *
 * Migrations d'origine : 0002_identity, 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface LoginFlowProps {
  children?: ReactNode;
}

/** Composant LoginFlow — squelette à compléter. */
export function LoginFlow({ children }: LoginFlowProps) {
  return <div data-component="login-flow">{children}</div>;
}
