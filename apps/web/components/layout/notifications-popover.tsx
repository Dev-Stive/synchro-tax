'use client';

/**
 * Rôle : Popover cloche : compteur non-lus, 5 dernières notifications, marquage lu au clic. Charge /v1/me/notifications?status=unread&limit=5. Toast sonner pour confirmer le marquage.
 *
 * Dépend de :
 *   - apps/web/features/notifications/api/api.ts
 *
 * Ressources DB touchées : notifications
 *
 * À implémenter :
 *   - export function NotificationsPopover()
 *
 * À respecter :
 *   - 'use client' obligatoire.
 *   - Poll toutes les 60 s (TanStack Query refetchInterval).
 *   - A11y : aria-live=polite sur le compteur.
 *
 * Migrations d'origine : 0009_platform
 */
import type { ReactNode } from 'react';

export interface NotificationsPopoverProps {
  children?: ReactNode;
}

/** Composant NotificationsPopover — squelette à compléter. */
export function NotificationsPopover({ children }: NotificationsPopoverProps) {
  return <div data-component="notifications-popover">{children}</div>;
}
