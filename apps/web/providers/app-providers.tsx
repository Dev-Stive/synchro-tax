'use client';

/**
 * Rôle : Agrège tous les providers client de l'application dans un
 * ordre de dépendance correct. Monté une seule fois dans
 * `app/[locale]/layout.tsx`.
 *
 * Dépend de :
 *   - `./theme-provider` (ThemeProvider — next-themes)
 *   - `./query-provider` (QueryProvider — TanStack Query)
 *   - `./toast-provider` (ToastProvider — Sonner)
 *
 * À respecter :
 *   - `'use client'` OBLIGATOIRE — tous les providers utilisent des
 *     hooks React et des API navigateur.
 *   - **Ordre d'imbrication** :
 *     1. `ThemeProvider` (outermost) — fournit le thème à tous les
 *        autres providers (Sonner en a besoin).
 *     2. `QueryProvider` — fournit le cache TanStack Query.
 *     3. `ToastProvider` — fournit le contexte Sonner.
 *   - `ToastProvider` DOIT être après `ThemeProvider` (il lit le thème
 *     via `useTheme()`).
 *   - `NextIntlClientProvider` n'est PAS ici — il est monté dans
 *     `app/[locale]/layout.tsx` car il dépend de `locale` et `messages`
 *     qui sont des props serveur.
 *   - Ne PAS ajouter d'autres providers ici sans justifier l'ordre —
 *     un provider mal ordonné peut casser silencieusement l'app
 *     (ex: Sonner sans thème → toasts toujours clairs en mode sombre).
 */

import type { ReactNode } from 'react';

import { QueryProvider } from './query-provider';
import { ThemeProvider } from './theme-provider';
import { ToastProvider } from './toast-provider';

export interface AppProvidersProps {
  /** Enfants à wrapper (le contenu de l'application). */
  children: ReactNode;
}

/**
 * Agrège les 3 providers client.
 *
 * @example
 * ```tsx
 * // app/[locale]/layout.tsx
 * <NextIntlClientProvider locale={locale} messages={messages}>
 *   <AppProviders>{children}</AppProviders>
 * </NextIntlClientProvider>
 * ```
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>{children}</ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
