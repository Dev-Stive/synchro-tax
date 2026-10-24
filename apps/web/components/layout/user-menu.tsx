'use client';

/**
 * Rôle : Dropdown du compte : Mon profil, Mes sessions, Préférences, Notifications, Déconnexion. Affiche initiales + email. Déconnexion → POST /api/auth/logout (BFF) → redirect /fr/login.
 *
 * Dépend de :
 *   - apps/web/lib/auth/session.ts
 *   - apps/web/lib/api/client.ts
 *
 * Ressources DB touchées : users
 *
 * À implémenter :
 *   - export function UserMenu()
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Ne jamais afficher le JWT — seulement les données utilisateur.
 *   - Déconnexion idempotente (double-clic = un seul appel).
 *
 * Migrations d'origine : 0002_identity
 */
import type { ReactNode } from 'react';

export interface UserMenuProps {
  children?: ReactNode;
}

/** Composant UserMenu — squelette à compléter. */
export function UserMenu({ children }: UserMenuProps) {
  return <div data-component="user-menu">{children}</div>;
}
