'use client';

/**
 * Rôle : 4 boutons d'action rapide : Nouvelle facture, Nouvelle dépense, Importer un relevé, Nouvelle déclaration. Chaque bouton vérifie la permission via PermissionGate et cache son action sinon.
 *
 * Dépend de :
 *   - apps/web/components/common/permission-gate.tsx
 *   - apps/web/i18n/navigation.ts
 *
 * À implémenter :
 *   - export function QuickActions()
 *
 * À respecter :
 *   - Server Component OK.
 *   - Actions invisibles si permission absente — pas seulement désactivées.
 */
import type { ReactNode } from 'react';

export interface QuickActionsProps {
  children?: ReactNode;
}

/** Composant QuickActions — squelette à compléter. */
export function QuickActions({ children }: QuickActionsProps) {
  return <div data-component="quick-actions">{children}</div>;
}
