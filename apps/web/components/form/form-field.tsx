'use client';

/**
 * Rôle : Champ de formulaire (label + erreur liée).
 *
 * À implémenter :
 *   - export function FormField({ label, error, children, htmlFor })
 */
import type { ReactNode } from 'react';

export interface FormFieldProps {
  children?: ReactNode;
}

/** Composant FormField — squelette à compléter. */
export function FormField({ children }: FormFieldProps) {
  return <div data-component="form-field">{children}</div>;
}
