'use client';

/**
 * Rôle : Provider de notifications toast basé sur Sonner.
 * Monte `<Toaster />` une seule fois, synchronisé avec le thème
 * courant (clair/sombre).
 *
 * Dépend de :
 *   - `sonner` (Toaster)
 *   - `next-themes` (useTheme — pour appliquer le thème au Toaster)
 *
 * À respecter :
 *   - `'use client'` OBLIGATOIRE — Sonner utilise des portal, context
 *     et `useEffect`.
 *   - **Un seul `<Toaster />`** dans toute l'app — le monter ici
 *     garantit qu'il est présent partout via `AppProviders`.
 *   - `theme` DOIT être synchronisé avec next-themes pour que les
 *     toasts soient lisibles en clair et en sombre.
 *   - `richColors` → couleurs sémantiques (success/error/warning/info).
 *   - `closeButton` → l'utilisateur peut fermer un toast persistant.
 *   - `position="top-right"` → standard des dashboards.
 *   - `duration={4000}` → 4 s ; les toasts `error` peuvent passer
 *     `duration: Infinity` à l'appel si nécessaire.
 *   - Les styles CSS utilisent les tokens oklch du thème (via
 *     `--normal-bg`, `--normal-text`, `--normal-border`) pour rester
 *     cohérents avec `packages/ui`.
 *
 * @example
 * ```tsx
 * import { toast } from 'sonner';
 * toast.success('Facture enregistrée');
 * toast.error('Erreur de connexion', { duration: Infinity });
 * ```
 */

import type { ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { Toaster as Sonner, type ToasterProps } from '@workspace/ui/components/sonner';

export interface ToastProviderProps {
  /** Enfants à wrapper (généralement le reste de l'app). */
  children: ReactNode;
}

/**
 * Fournit le contexte Sonner à toute l'application.
 *
 * ⚠️ Ne PAS monter un autre `<Toaster />` ailleurs — un seul suffit
 * et évite les toasts dupliqués.
 */
export function ToastProvider({ children }: ToastProviderProps) {
  const { theme = 'system' } = useTheme();

  return (
    <>
      {children}
      <Sonner
        theme={theme as ToasterProps['theme']}
        className="toaster group"
        position="top-right"
        richColors
        closeButton
        duration={4000}
        style={
          {
            '--normal-bg': 'var(--popover)',
            '--normal-text': 'var(--popover-foreground)',
            '--normal-border': 'var(--border)',
            '--border-radius': 'var(--radius)',
          } as React.CSSProperties
        }
        toastOptions={{
          classNames: {
            toast: 'cn-toast',
          },
        }}
      />
    </>
  );
}
