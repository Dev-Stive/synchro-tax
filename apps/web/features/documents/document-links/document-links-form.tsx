'use client';

/**
 * Rôle : Formulaire de `document_links` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/documents/document-links/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : document_links
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0008_payments_links
 */
import type { ReactNode } from 'react';

export interface DocumentLinksFormProps {
  children?: ReactNode;
}

/** Composant DocumentLinksForm — squelette à compléter. */
export function DocumentLinksForm({ children }: DocumentLinksFormProps) {
  return <div data-component="document-links-form">{children}</div>;
}
