'use client';

/**
 * Rôle : Affichage date formatée (locale + fuseau).
 *
 * Dépend de :
 *   - apps/web/lib/format/date.ts
 *
 * À implémenter :
 *   - export function DateDisplay({ date })
 */
import type { ReactNode } from 'react';

export interface DateDisplayProps {
  children?: ReactNode;
}

/** Composant DateDisplay — squelette à compléter. */
export function DateDisplay({ children }: DateDisplayProps) {
  return <div data-component="date-display">{children}</div>;
}
