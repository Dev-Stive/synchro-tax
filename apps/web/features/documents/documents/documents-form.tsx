'use client';

/**
 * Rôle : Formulaire de `documents` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/documents/documents/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : documents
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0004_accounting
 */
import type { ReactNode } from 'react';

export interface DocumentsFormProps {
  children?: ReactNode;
}

/** Composant DocumentsForm — squelette à compléter. */
export function DocumentsForm({ children }: DocumentsFormProps) {
  return <div data-component="documents-form">{children}</div>;
}
