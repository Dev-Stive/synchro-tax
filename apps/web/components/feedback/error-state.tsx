'use client';

/**
 * Rôle : Alias de common/error-state.
 *
 * Dépend de :
 *   - apps/web/components/common/error-state.tsx
 *
 * À implémenter :
 *   - export { ErrorState } from '@/components/common/error-state'
 */
import type { ReactNode } from 'react';

export interface ErrorStateProps {
  children?: ReactNode;
}

/** Composant ErrorState — squelette à compléter. */
export function ErrorState({ children }: ErrorStateProps) {
  return <div data-component="error-state">{children}</div>;
}
