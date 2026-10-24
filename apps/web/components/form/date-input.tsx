'use client';

/**
 * Rôle : Input date (locale, fuseau).
 *
 * À implémenter :
 *   - export function DateInput({ value, onChange })
 */
import type { ReactNode } from 'react';

export interface DateInputProps {
  children?: ReactNode;
}

/** Composant DateInput — squelette à compléter. */
export function DateInput({ children }: DateInputProps) {
  return <div data-component="date-input">{children}</div>;
}
