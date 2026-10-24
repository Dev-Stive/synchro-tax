'use client';

/**
 * Rôle : Number input.
 *
 * À implémenter :
 *   - export function NumberInput({ value, onChange })
 */
import type { ReactNode } from 'react';

export interface NumberInputProps {
  children?: ReactNode;
}

/** Composant NumberInput — squelette à compléter. */
export function NumberInput({ children }: NumberInputProps) {
  return <div data-component="number-input">{children}</div>;
}
