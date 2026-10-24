'use client';

/**
 * Rôle : Indicateur d'étapes.
 *
 * À implémenter :
 *   - export function StepIndicator({ steps, current })
 */
import type { ReactNode } from 'react';

export interface StepIndicatorProps {
  children?: ReactNode;
}

/** Composant StepIndicator — squelette à compléter. */
export function StepIndicator({ children }: StepIndicatorProps) {
  return <div data-component="step-indicator">{children}</div>;
}
