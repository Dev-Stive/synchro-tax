'use client';

/**
 * Rôle : Aide contextuelle sous un champ.
 *
 * À implémenter :
 *   - export function FormHelp({ children })
 */
import type { ReactNode } from 'react';

export interface FormHelpProps {
  children?: ReactNode;
}

/** Composant FormHelp — squelette à compléter. */
export function FormHelp({ children }: FormHelpProps) {
  return <div data-component="form-help">{children}</div>;
}
