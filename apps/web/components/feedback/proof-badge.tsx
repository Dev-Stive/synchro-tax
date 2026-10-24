'use client';

/**
 * Rôle : Badge interne vs confirmation externe.
 *
 * À implémenter :
 *   - export function ProofBadge({ source })
 */
import type { ReactNode } from 'react';

export interface ProofBadgeProps {
  children?: ReactNode;
}

/** Composant ProofBadge — squelette à compléter. */
export function ProofBadge({ children }: ProofBadgeProps) {
  return <div data-component="proof-badge">{children}</div>;
}
