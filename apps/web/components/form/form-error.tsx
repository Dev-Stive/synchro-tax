'use client';

/**
 * Rôle : Message d'erreur de formulaire.
 *
 * À implémenter :
 *   - export function FormError({ children })
 */
import type { ReactNode } from 'react';

export interface FormErrorProps {
  children?: ReactNode;
}

/** Composant FormError — squelette à compléter. */
export function FormError({ children }: FormErrorProps) {
  return <div data-component="form-error">{children}</div>;
}
