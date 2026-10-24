'use client';

/**
 * Rôle : Section de formulaire.
 *
 * À implémenter :
 *   - export function FormSection({ title, children })
 */
import type { ReactNode } from 'react';

export interface FormSectionProps {
  children?: ReactNode;
}

/** Composant FormSection — squelette à compléter. */
export function FormSection({ children }: FormSectionProps) {
  return <div data-component="form-section">{children}</div>;
}
