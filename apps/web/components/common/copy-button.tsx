'use client';

/**
 * Rôle : Bouton copier dans le presse-papier.
 *
 * À implémenter :
 *   - export function CopyButton({ value })
 */
import type { ReactNode } from 'react';

export interface CopyButtonProps {
  children?: ReactNode;
}

/** Composant CopyButton — squelette à compléter. */
export function CopyButton({ children }: CopyButtonProps) {
  return <div data-component="copy-button">{children}</div>;
}
