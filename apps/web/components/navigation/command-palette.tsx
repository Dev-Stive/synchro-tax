'use client';

/**
 * Rôle : Palette de commandes ⌘K.
 *
 * À implémenter :
 *   - export function CommandPalette()
 */
import type { ReactNode } from 'react';

export interface CommandPaletteProps {
  children?: ReactNode;
}

/** Composant CommandPalette — squelette à compléter. */
export function CommandPalette({ children }: CommandPaletteProps) {
  return <div data-component="command-palette">{children}</div>;
}
