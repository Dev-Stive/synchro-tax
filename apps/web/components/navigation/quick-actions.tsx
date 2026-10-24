'use client';

/**
 * Rôle : Actions rapides (navigation secondaire).
 *
 * À implémenter :
 *   - export function QuickActions()
 */
import type { ReactNode } from 'react';

export interface QuickActionsProps {
  children?: ReactNode;
}

/** Composant QuickActions — squelette à compléter. */
export function QuickActions({ children }: QuickActionsProps) {
  return <div data-component="quick-actions">{children}</div>;
}
