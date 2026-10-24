'use client';

/**
 * Rôle : Input monétaire (décimales, devise).
 *
 * À implémenter :
 *   - export function MoneyInput({ value, onChange, currency })
 */
import type { ReactNode } from 'react';

export interface MoneyInputProps {
  children?: ReactNode;
}

/** Composant MoneyInput — squelette à compléter. */
export function MoneyInput({ children }: MoneyInputProps) {
  return <div data-component="money-input">{children}</div>;
}
