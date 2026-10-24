'use client';

/**
 * Rôle : Alias de common/empty-state.
 *
 * Dépend de :
 *   - apps/web/components/common/empty-state.tsx
 *
 * À implémenter :
 *   - export { EmptyState } from '@/components/common/empty-state'
 */
import type { ReactNode } from 'react';

export interface EmptyStateProps {
  children?: ReactNode;
}

/** Composant EmptyState — squelette à compléter. */
export function EmptyState({ children }: EmptyStateProps) {
  return <div data-component="empty-state">{children}</div>;
}
