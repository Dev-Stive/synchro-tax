'use client';

/**
 * Rôle : Dialog de confirmation pour actions sensibles.
 *
 * À implémenter :
 *   - export function ConfirmDialog({ open, onConfirm, onCancel, title, description })
 */
import type { ReactNode } from 'react';

export interface ConfirmDialogProps {
  children?: ReactNode;
}

/** Composant ConfirmDialog — squelette à compléter. */
export function ConfirmDialog({ children }: ConfirmDialogProps) {
  return <div data-component="confirm-dialog">{children}</div>;
}
