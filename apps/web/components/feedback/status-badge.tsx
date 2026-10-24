'use client';

/**
 * Rôle : Alias de common/status-badge.
 *
 * Dépend de :
 *   - apps/web/components/common/status-badge.tsx
 *
 * À implémenter :
 *   - export { StatusBadge } from '@/components/common/status-badge'
 */
import type { ReactNode } from 'react';

export interface StatusBadgeProps {
  children?: ReactNode;
}

/** Composant StatusBadge — squelette à compléter. */
export function StatusBadge({ children }: StatusBadgeProps) {
  return <div data-component="status-badge">{children}</div>;
}
