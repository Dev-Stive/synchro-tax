'use client';

/**
 * Rôle : Saisie du code de vérification à 6 chiffres. Auto-focus, auto-submit à 6 chiffres, bouton 'Renvoyer' avec cooldown 60 s. Limite 5 essais. POST /v1/auth/verify-contact. Après succès → /fr/o/new (création d'organisation).
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : verification_challenges
 *
 * À implémenter :
 *   - export function VerifyForm({ challengeId, channel })
 *   - async function onSubmit(code: string)
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Input inputMode=numeric, autocomplete=one-time-code.
 *   - Le code n'est jamais loggué (même en debug).
 *   - Affiche les 60 s restantes avant renvoi autorisé.
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface VerifyFormProps {
  children?: ReactNode;
}

/** Composant VerifyForm — squelette à compléter. */
export function VerifyForm({ children }: VerifyFormProps) {
  return <div data-component="verify-form">{children}</div>;
}
