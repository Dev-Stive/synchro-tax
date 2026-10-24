'use client';

/**
 * Rôle : Sélecteur de langue fr/en/es/pt/ar. Change l'URL locale via le router i18n de next-intl (useRouter de navigation.ts). Affiche le code ISO + drapeau. Persiste via cookie NEXT_LOCALE.
 *
 * Dépend de :
 *   - apps/web/i18n/navigation.ts
 *   - apps/web/i18n/routing.ts
 *
 * À implémenter :
 *   - export function LocaleSwitcher()
 *
 * À respecter :
 *   - 'use client' obligatoire (change l'URL).
 *   - Respecte prefers-reduced-motion.
 *   - RTL auto pour l'arabe via dir=rtl sur <html>.
 */
import type { ReactNode } from 'react';

export interface LocaleSwitcherProps {
  children?: ReactNode;
}

/** Composant LocaleSwitcher — squelette à compléter. */
export function LocaleSwitcher({ children }: LocaleSwitcherProps) {
  return <div data-component="locale-switcher">{children}</div>;
}
