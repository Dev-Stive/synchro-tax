'use client';

/**
 * Rôle : Provider TanStack Query v5 configuré pour l'App Router.
 *
 * Dépend de :
 *   - `@tanstack/react-query` (QueryClient, QueryClientProvider)
 *   - `@tanstack/react-query-devtools` (ReactQueryDevtools — dev only)
 *
 * À respecter :
 *   - `'use client'` OBLIGATOIRE — QueryClient doit vivre côté client.
 *   - **Une seule instance par app** : `useState(() => new QueryClient())`
 *     garantit que le client est créé une fois au premier rendu et
 *     persiste entre les re-renders (pas de recréation à chaque
 *     re-render comme avec `useMemo`).
 *   - `staleTime: 30_000` → les données restent fraîches 30 s avant
 *     un refetch automatique (évite les requêtes en rafale).
 *   - `retry: 1` → une seule tentative supplémentaire en cas d'échec
 *     (pas 3 — l'API a ses propres retries côté serveur).
 *   - `refetchOnWindowFocus: false` → pas de refetch intempestif quand
 *     l'utilisateur revient sur l'onglet (le realtime est géré par
 *     les subscriptions WebSocket / SSE si nécessaire).
 *   - `ReactQueryDevtools` n'est monté **qu'en développement**
 *     (`process.env.NODE_ENV !== 'production'`). Next.js élimine le
 *     bundle devtools au build (dead code elimination).
 *
 * ⚠️ Pour Next.js App Router, `@tanstack/react-query-devtools` doit
 * être installé en `devDependencies` — le tree-shaking de Turbopack
 * le supprime automatiquement en production.[reference:8]
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState, type ReactNode } from 'react';

export interface QueryProviderProps {
  /** Enfants à wrapper (généralement le reste de l'app). */
  children: ReactNode;
}

/**
 * Fournit un `QueryClient` singleton à toute l'application.
 *
 * @example
 * ```tsx
 * <QueryProvider>
 *   <App />
 * </QueryProvider>
 * ```
 */
export function QueryProvider({ children }: QueryProviderProps) {
  // `useState(() => new QueryClient())` garantit la création unique
  // au premier render du composant, et la persistance entre re-renders.
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      {children}
      {process.env.NODE_ENV !== 'production' && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
