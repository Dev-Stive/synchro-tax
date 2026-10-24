'use client';

/**
 * Rôle : Formulaire de récupération en deux étapes : 1) saisie email/téléphone → POST /v1/auth/password-reset/request ; 2) code + nouveau mot de passe → POST /v1/auth/password-reset/confirm. Toujours répondre 'si le compte existe, un code a été envoyé' (anti-énumération).
 *
 * Dépend de :
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : verification_challenges, users
 *
 * À implémenter :
 *   - export function PasswordResetForm()
 *   - async function onSubmitRequest(values)
 *   - async function onSubmitConfirm(values)
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Nouveau mot de passe ≥ 8 caractères.
 *   - Message neutre sur l'existence du compte.
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface PasswordResetFormProps {
  children?: ReactNode;
}

/** Composant PasswordResetForm — squelette à compléter. */
export function PasswordResetForm({ children }: PasswordResetFormProps) {
  return <div data-component="password-reset-form">{children}</div>;
}
