'use client';

/**
 * Rôle : Formulaire de `devices` (react-hook-form + Zod).
 *
 * Dépend de :
 *   - apps/web/features/auth/devices/schema.ts
 *   - apps/web/components/common/confirm-dialog.tsx
 *
 * Ressources DB touchées : devices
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

export interface DevicesFormProps {
  children?: ReactNode;
}

/** Composant DevicesForm — squelette à compléter. */
export function DevicesForm({ children }: DevicesFormProps) {
  return <div data-component="devices-form">{children}</div>;
}
