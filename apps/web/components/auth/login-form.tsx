'use client';

/**
 * Rôle : Formulaire de connexion (email/téléphone + mot de passe). Zod (loginSchema) : email OU E.164, mot de passe ≥ 8. react-hook-form + resolver. Soumission → POST /api/auth/login (BFF). Si mfaRequired=true → /mfa. Si 401 → message générique sans révéler si le compte existe (anti-énumération).
 *
 * Dépend de :
 *   - apps/web/features/auth/schemas/index.ts
 *   - apps/web/features/auth/api/api.ts
 *
 * Ressources DB touchées : users, user_sessions
 *
 * À implémenter :
 *   - export function LoginForm({ onSuccess })
 *   - async function onSubmit(values: LoginDto)
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Autocomplete : email, current-password.
 *   - Pas de détail sur l'existence du compte (anti-énumération).
 *   - Rate limit géré côté API (429 → message dédié).
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface LoginFormProps {
  children?: ReactNode;
}

/** Composant LoginForm — squelette à compléter. */
export function LoginForm({ children }: LoginFormProps) {
  return <div data-component="login-form">{children}</div>;
}
