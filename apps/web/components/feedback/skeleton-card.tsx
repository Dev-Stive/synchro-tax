'use client';

/**
 * Rôle : Squelette de carte (chargement).
 *
 * À implémenter :
 *   - export function SkeletonCard()
 */
import type { ReactNode } from 'react';

export interface SkeletonCardProps {
  children?: ReactNode;
}

/** Composant SkeletonCard — squelette à compléter. */
export function SkeletonCard({ children }: SkeletonCardProps) {
  return <div data-component="skeleton-card">{children}</div>;
}
