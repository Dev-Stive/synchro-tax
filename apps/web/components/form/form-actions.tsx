'use client';

/**
 * Rôle : Actions de formulaire (submit + cancel).
 *
 * À implémenter :
 *   - export function FormActions({ submitting, onCancel })
 */
import type { ReactNode } from 'react';

export interface FormActionsProps {
  children?: ReactNode;
}

/** Composant FormActions — squelette à compléter. */
export function FormActions({ children }: FormActionsProps) {
  return <div data-component="form-actions">{children}</div>;
}
