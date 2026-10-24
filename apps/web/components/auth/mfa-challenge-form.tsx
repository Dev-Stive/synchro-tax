'use client';

/**
 * Rôle : Challenge du second facteur : TOTP (6 chiffres) ou SMS. Affiche les 60 s de validité du code. POST /v1/auth/mfa/challenge. Si succès, cookie guc_session posé et redirection vers /fr/o/{org}/dashboard. Si échec répété (>5), verrouillage temporaire.
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : mfa_factors
 *
 * À implémenter :
 *   - export function MfaChallengeForm({ factorId, kind })
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Input inputMode=numeric, autocomplete=one-time-code.
 *   - Le code TOTP n'est jamais loggué.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface MfaChallengeFormProps {
  children?: ReactNode;
}

/** Composant MfaChallengeForm — squelette à compléter. */
export function MfaChallengeForm({ children }: MfaChallengeFormProps) {
  return <div data-component="mfa-challenge-form">{children}</div>;
}
