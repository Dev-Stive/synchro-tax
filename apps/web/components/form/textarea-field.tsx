'use client';

/**
 * Rôle : Textarea field.
 *
 * À implémenter :
 *   - export function TextareaField({ value, onChange })
 */
import type { ReactNode } from 'react';

export interface TextareaFieldProps {
  children?: ReactNode;
}

/** Composant TextareaField — squelette à compléter. */
export function TextareaField({ children }: TextareaFieldProps) {
  return <div data-component="textarea-field">{children}</div>;
}
