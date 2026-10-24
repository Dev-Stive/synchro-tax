'use client';

/**
 * Rôle : Spinner de chargement.
 *
 * À implémenter :
 *   - export function LoadingSpinner({ size })
 */
import type { ReactNode } from 'react';

export interface LoadingSpinnerProps {
  children?: ReactNode;
}

/** Composant LoadingSpinner — squelette à compléter. */
export function LoadingSpinner({ children }: LoadingSpinnerProps) {
  return <div data-component="loading-spinner">{children}</div>;
}
