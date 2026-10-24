'use client';

/**
 * Rôle : Select field.
 *
 * À implémenter :
 *   - export function SelectField({ options, value, onChange })
 */
import type { ReactNode } from 'react';

export interface SelectFieldProps {
  children?: ReactNode;
}

/** Composant SelectField — squelette à compléter. */
export function SelectField({ children }: SelectFieldProps) {
  return <div data-component="select-field">{children}</div>;
}
