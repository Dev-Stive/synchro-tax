'use client';

/**
 * Rôle : Agrège tous les providers client de l'application dans un
 * ordre de dépendance correct. Monté une seule fois dans
 * `app/[locale]/layout.tsx`.
 *
 * **Ordre d'imbrication (de l'extérieur vers l'intérieur)** :
 *
 *   1. **`ThemeProvider`** (next-themes) — outermost. Fournit le thème
 *      à tous les autres providers. `ToastProvider` en dépend
 *      (Sonner lit le thème pour ses couleurs).
 *
 *   2. **`QueryProvider`** (TanStack Query) — fournit le `QueryClient`.
 *      `AuthProvider` en dépend (via `useQueryClient()` pour
 *      `queryClient.clear()` au logout).
 *
 *   3. **`AuthProvider`** — contexte d'authentification. Dépend de
 *      `QueryProvider` (`clearSession` doit pouvoir vider le cache)
 *      ET de `initialSession` (prop SSR). Fournit `useAuth()` aux
 *      Client Components.
 *
 *   4. **`ToastProvider`** (Sonner) — innermost. Dépend de
 *      `ThemeProvider` (thème) mais pas des autres. Innermost car
 *      les toasts doivent pouvoir être déclenchés depuis n'importe
 *      quel composant enfant, y compris les composants qui
 *      consomment `useAuth()`.
 *
 * ⚠️ **`NextIntlClientProvider` N'EST PAS ici** — il est monté dans
 *    `app/[locale]/layout.tsx` (Server Component) car il dépend de
 *    `locale` et `messages` (props serveur chargées côté serveur).
 *    Il enveloppe `<AppProviders>` de l'extérieur.
 *
 * ⚠️ **`initialSession` — obligatoire** — vient du Server Component
 *    `app/[locale]/layout.tsx` (`await getSession(locale)`). Peut
 *    être `null` (user non authentifié), mais le prop lui-même est
 *    requis (pas optionnel) pour éviter les bugs silencieux si
 *    quelqu'un monte `<AppProviders>` sans session.
 *
 * ⚠️ **Ne PAS ajouter d'autres providers ici sans justifier l'ordre** —
 *    un provider mal ordonné casse l'app silencieusement (ex. Sonner
 *    sans thème → toasts toujours clairs en mode sombre ; AuthProvider
 *    avant QueryProvider → `useQueryClient()` throw).
 *
 * Dépend de :
 *   - `react` (`ReactNode`)
 *   - `@/lib/auth/session` (TYPE SEULEMENT — `Session`)
 *   - `./theme-provider` (`ThemeProvider` — next-themes)
 *   - `./query-provider` (`QueryProvider` — TanStack Query)
 *   - `./auth-provider` (`AuthProvider` — contexte auth)
 *   - `./toast-provider` (`ToastProvider` — Sonner)
 *
 * Utilisé par :
 *   - `app/[locale]/layout.tsx` — monté une fois, wrappe `{children}`
 *
 * Migrations d'origine : `0002_identity` (via `initialSession`).
 */

import type { ReactNode } from 'react';

import type { Session } from '@/lib/auth/session';

import { AuthProvider } from './auth-provider';
import { QueryProvider } from './query-provider';
import { ThemeProvider } from './theme-provider';
import { ToastProvider } from './toast-provider';

/**
 * Props de `<AppProviders>`.
 */
export interface AppProvidersProps {
  /** Enfants à wrapper (contenu de l'application). */
  children: ReactNode;
  /**
   * Session initiale SSR — fournie par
   * `await getSession(locale)` dans `app/[locale]/layout.tsx`.
   *
   * ⚠️ **Prop réactive** — après un `router.refresh()` (déclenché par
   *    `useLogin`, `useLogout`, `useMfaChallenge`, `useRefresh`),
   *    le layout serveur re-fetch la session et passe une nouvelle
   *    valeur. `AuthProvider` propage au state local via `useEffect`.
   */
  initialSession: Session | null;
}

/**
 * Agrège les 4 providers client dans l'ordre de dépendance correct.
 *
 * @param props - `{ children, initialSession }`.
 * @returns L'arbre providers imbriqués.
 *
 * @example Montage dans le layout serveur
 *   ```tsx
 *   // app/[locale]/layout.tsx
 *   import { getSession } from '@/lib/auth/session';
 *
 *   export default async function LocaleLayout({ children, params }) {
 *     const { locale } = await params;
 *     const messages = await getMessages();
 *     const session = await getSession(locale);
 *
 *     return (
 *       <html lang={locale}>
 *         <body>
 *           <NextIntlClientProvider locale={locale} messages={messages}>
 *             <AppProviders initialSession={session}>
 *               {children}
 *             </AppProviders>
 *           </NextIntlClientProvider>
 *         </body>
 *       </html>
 *     );
 *   }
 *   ```
 */
export function AppProviders({ children, initialSession }: AppProvidersProps) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <AuthProvider initialSession={initialSession}>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
