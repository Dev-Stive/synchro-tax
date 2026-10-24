'use client';

/**
 * Rôle : Enrôlement MFA : TOTP (QR code + secret) ou SMS (numéro à confirmer). Étapes : 1) choisir le type, 2) scanner le QR / saisir le numéro, 3) confirmer avec un code. Affiche les codes de secours UNE SEULE FOIS (10 codes à usage unique).
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : mfa_factors, mfa_recovery_codes
 *
 * À implémenter :
 *   - export function MfaEnrollForm()
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Le secret TOTP et les codes de secours ne sont affichés qu'une fois.
 *   - Bouton 'J'ai sauvegardé mes codes' obligatoire pour continuer.
 *   - Ne jamais stocker les codes de secours côté client (localStorage interdit).
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface MfaEnrollFormProps {
  children?: ReactNode;
}

/** Composant MfaEnrollForm — squelette à compléter. */
export function MfaEnrollForm({ children }: MfaEnrollFormProps) {
  return <div data-component="mfa-enroll-form">{children}</div>;
}
