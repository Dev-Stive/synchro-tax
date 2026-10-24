'use client';

/**
 * Rôle : Formulaire de `data_requests` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/compliance/data-requests/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : data_requests
 *
 * À implémenter :
 *   - export function Form({ initial, onSubmit })
 *
 * À respecter :
 *   - react-hook-form + Zod resolver.
 *   - Le serveur reste l'autorité de validation.
 *
 * Migrations d'origine : 0019_channels_security
 */
import type { ReactNode } from 'react';

export interface DataRequestsFormProps {
  children?: ReactNode;
}

/** Composant DataRequestsForm — squelette à compléter. */
export function DataRequestsForm({ children }: DataRequestsFormProps) {
  return <div data-component="data-requests-form">{children}</div>;
}
