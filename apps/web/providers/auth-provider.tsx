'use client';

/**
 * Rôle : **Contexte d'authentification client** — expose la session
 * courante (`user` + `organizations`) à tous les Client Components, et
 * fournit les mutations de session (`setSession` / `clearSession`) pour
 * que les hooks d'auth (login, mfa-challenge, logout, refresh) puissent
 * propager les changements d'état sans re-render global de l'arbre
 * serveur.
 *
 * **Architecture — 2 sources de vérité complémentaires** :
 *
 *   1. **Server Components** — `getSession(locale)` de
 *      `@/lib/auth/session` charge la session via `/v1/me` +
 *      `/v1/me/organizations` (React.cache, HTTP server-to-server).
 *      Source de vérité pour le rendu RSC initial.
 *
 *   2. **Client Components** — `useAuth()` (ce fichier) lit l'état
 *      local `session` initialisé par `initialSession` (hydratation
 *      SSR depuis le layout serveur) et mis à jour par les hooks
 *      (`useLogin` → `setSession`, `useLogout` → `clearSession`).
 *
 * ⚠️ **Sync prop → state via `useEffect`** — `initialSession` vient du
 *    Server Component `app/[locale]/layout.tsx`. Après un
 *    `router.refresh()` (déclenché par les hooks login/logout/refresh),
 *    Next.js ré-exécute le layout côté serveur avec le NOUVEAU cookie
 *    (posé ou effacé par le BFF), donc `getSession()` renvoie la
 *    session à jour, donc `initialSession` change côté client. Sans
 *    `useEffect`, `useState(initialSession)` ne se mettrait PAS à jour
 *    sur changement de prop (React n'initialise le state qu'au premier
 *    mount). L'effet force la propagation.
 *
 * ⚠️ **Pas de `useQuery` interne** — on pourrait fetcher `/v1/me` via
 *    React Query (`authKeys.me()`) pour un state 100% client. Mais :
 *      - doublonnerait l'appel fait par le layout serveur (2 fetches
 *        pour la même donnée au boot) ;
 *      - décalerait le premier render client (attendre le fetch) ;
 *      - compliquerait le logout (`queryClient.clear()` + state
 *        provider à reset, redondant).
 *    Le state local + `router.refresh()` est plus simple et évite
 *    les race conditions entre RSC et client.
 *
 * ⚠️ **`import type` uniquement sur `@/lib/auth/session`** — ce module
 *    importe `@/lib/api/server` (`serverRequest`, `cookies()` —
 *    server-only). Un import runtime casserait le build client. Seuls
 *    les TYPES (`Session`, `SessionUser`, `SessionOrganization`) sont
 *    importés via `import type` (erased at compile-time).
 *
 * ⚠️ **`setSession` / `clearSession` — callbacks stables** — `useCallback`
 *    pour garantir que les hooks qui les référencent (`useLogin`,
 *    `useLogout`) ne re-créent pas leur mutation à chaque render.
 *
 * ⚠️ **`useAuth()` — throw si hors provider** — erreur explicite au
 *    lieu d'un `undefined` silencieux. Force à wrapper l'arbre dans
 *    `<AppProviders>` (qui inclut `<AuthProvider>`).
 *
 * Dépend de :
 *   - `react` (`createContext`, `useCallback`, `useContext`, `useEffect`,
 *     `useMemo`, `useState`)
 *   - `@/lib/auth/session` (TYPES SEULEMENT — `Session`, `SessionUser`,
 *     `SessionOrganization`)
 *
 * Utilisé par :
 *   - `providers/app-providers.tsx` — monté à la racine client
 *   - `app/[locale]/layout.tsx` — passe `initialSession` (via AppProviders)
 *   - `features/auth/hooks/use-login.ts` — `setSession()` après succès
 *   - `features/auth/hooks/use-mfa-challenge.ts` — `setSession()` après succès
 *   - `features/auth/hooks/use-refresh.ts` — optionnel (le refresh
 *     prolonge le TTL, le contenu user/orgs ne change pas)
 *   - `features/auth/hooks/use-logout.ts` — `clearSession()` après succès
 *   - Tout Client Component qui affiche le nom de l'utilisateur ou
 *     route vers une organisation (`useAuth().user`, `.organizations`)
 *
 * Migrations d'origine : `0002_identity` (users, user_sessions).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import type { Session, SessionOrganization, SessionUser } from '@/lib/auth/session';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Alias sémantique pour la session exposée par le contexte.
 *
 * ⚠️ **Identique à `Session` de `@/lib/auth/session`** (même shape).
 *    On garde un alias distinct pour permettre l'évolution future
 *    (champs additionnels côté client, ex. `preferences` locaux non
 *    persistés côté serveur) sans casser l'API du hook.
 */
export type AuthSession = Session;

/** Alias sémantique de l'utilisateur exposé par le contexte. */
export type AuthUser = SessionUser;

/** Alias sémantique d'une organisation exposée par le contexte. */
export type AuthOrganization = SessionOrganization;

/**
 * Valeur du contexte — exposée via `useAuth()`.
 *
 * ⚠️ **`session` vs `user` + `organizations`** — les 2 formes sont
 *    exposées :
 *      - `session` pour le cas où le caller a besoin du tuple complet
 *        (ex. `setSession(otherSession)` après login) ;
 *      - `user` + `organizations` pour les calls fréquents (accès
 *        direct sans double déréférencement `session?.user`).
 *    Les 3 champs sont toujours cohérents (dérivés du même `session`).
 */
export interface AuthContextValue {
  /** Session complète (`null` si non authentifié). */
  session: AuthSession | null;
  /** Utilisateur (`null` si non authentifié). */
  user: AuthUser | null;
  /** Organisations accessibles (vide si non authentifié). */
  organizations: AuthOrganization[];
  /** Raccourci : `session !== null`. */
  isAuthenticated: boolean;
  /**
   * Met à jour la session — appelé par les hooks login / mfa / refresh
   * après succès (state optimiste).
   *
   * ⚠️ **Suivi de `router.refresh()`** — le hook qui appelle
   *    `setSession` DOIT aussi appeler `router.refresh()` pour
   *    synchroniser les Server Components. Sinon, les RSC continuent
   *    à afficher l'ancienne session (décalage visible).
   */
  setSession: (session: AuthSession | null) => void;
  /**
   * Réinitialise la session à `null` — appelé par `useLogout` après
   * le succès du BFF.
   *
   * ⚠️ **Suivi de `router.push('/login')` + `router.refresh()`** —
   *    sans navigation, la page courante reste affichée avec un
   *    `useAuth().user` null → composants null-safe requis.
   */
  clearSession: () => void;
}

/**
 * Props de `<AuthProvider>`.
 */
export interface AuthProviderProps {
  /** Enfants (typiquement le reste de l'app, wrappés par AppProviders). */
  children: ReactNode;
  /**
   * Session initiale fournie par le Server Component `app/[locale]/layout.tsx`.
   * `null` si l'utilisateur n'est pas authentifié au boot.
   *
   * ⚠️ **Prop réactive** — un `router.refresh()` côté client déclenche
   *    un re-render du layout serveur, qui re-fetch `getSession()` et
   *    passe une nouvelle valeur. L'effet interne du provider propage
   *    au state local.
   */
  initialSession: AuthSession | null;
}

// ════════════════════════════════════════════════════════════════════════════
// CONTEXTE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Contexte React — `null` par défaut, valeur fournie par `<AuthProvider>`.
 *
 * ⚠️ **Non exporté** — l'accès au contexte se fait UNIQUEMENT via
 *    `useAuth()`. Exporter le contexte permettrait `useContext(AuthContext)`
 *    qui by-passe le guard `if (ctx === null) throw`. On préfère forcer
 *    le guard.
 */
const AuthContext = createContext<AuthContextValue | null>(null);

// ════════════════════════════════════════════════════════════════════════════
// PROVIDER
// ════════════════════════════════════════════════════════════════════════════

/**
 * Fournit le contexte d'authentification à tous les Client Components.
 *
 * @param props - `{ children, initialSession }`.
 * @returns `<AuthContext.Provider>` wrappant les enfants.
 *
 * @example Montage dans le layout serveur
 *   ```tsx
 *   // app/[locale]/layout.tsx (Server Component)
 *   const session = await getSession(locale);
 *   return (
 *     <NextIntlClientProvider locale={locale} messages={messages}>
 *       <AppProviders initialSession={session}>
 *         {children}
 *       </AppProviders>
 *     </NextIntlClientProvider>
 *   );
 *   ```
 *
 * @example Consommation dans un Client Component
 *   ```tsx
 *   'use client';
 *   function Header() {
 *     const { user, isAuthenticated } = useAuth();
 *     return isAuthenticated ? <p>{user.fullName}</p> : <LoginLink />;
 *   }
 *   ```
 */
export function AuthProvider({ children, initialSession }: AuthProviderProps): React.JSX.Element {
  // ── État local — initialisé depuis la prop SSR ─────────────────────
  const [session, setSessionState] = useState<AuthSession | null>(initialSession);

  // ── Sync prop → state — CRITIQUE pour router.refresh() ─────────────
  //
  // ⚠️ **Sans cet effet** — après login (BFF pose cookie) +
  //    `router.refresh()`, le layout serveur re-render avec la
  //    nouvelle `initialSession`, mais le `useState` ne se mettrait
  //    JAMAIS à jour (React n'initialise qu'au premier mount). Le
  //    client resterait `isAuthenticated: false` alors que les RSC
  //    afficheraient l'utilisateur → incohérence visible (header
  //    montre "Se connecter" mais la page montre le dashboard).
  //
  // ⚠️ **Pas de boucle infinie** — `setSessionState(initialSession)`
  //    avec `initialSession` inchangé ne déclenche pas de re-render
  //    (Object.is sur la référence). Seul un CHANGEMENT de
  //    `initialSession` (nouvelle session après refresh) déclenche
  //    le cycle.
  useEffect(() => {
    setSessionState(initialSession);
  }, [initialSession]);

  // ── Actions — stables pour les hooks consommateurs ─────────────────
  const setSession = useCallback((next: AuthSession | null) => {
    setSessionState(next);
  }, []);

  const clearSession = useCallback(() => {
    setSessionState(null);
  }, []);

  // ── Valeur mémoïsée — évite les re-renders des consommateurs ───────
  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      organizations: session?.organizations ?? [],
      isAuthenticated: session !== null,
      setSession,
      clearSession,
    }),
    [session, setSession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK CONSOMMATEUR
// ════════════════════════════════════════════════════════════════════════════

/**
 * Accède au contexte d'authentification.
 *
 * @returns `AuthContextValue` — `{ session, user, organizations,
 *          isAuthenticated, setSession, clearSession }`.
 *
 * @throws Error si appelé en dehors d'un `<AuthProvider>` — guard
 *         explicite contre le "null silencieux" (bug de composition
 *         difficile à diagnostiquer).
 *
 * @example Afficher le nom de l'utilisateur
 *   ```tsx
 *   'use client';
 *   function UserBadge() {
 *     const { user } = useAuth();
 *     return user ? <span>{user.fullName}</span> : null;
 *   }
 *   ```
 *
 * @example Router vers la 1ʳᵉ organisation
 *   ```tsx
 *   'use client';
 *   function OrgSwitcher() {
 *     const { organizations } = useAuth();
 *     const router = useRouter();
 *     const firstOrg = organizations[0];
 *     return (
 *       <button onClick={() => firstOrg && router.push(`/o/${firstOrg.id}/dashboard`)}>
 *         Ouvrir {firstOrg?.displayName ?? '—'}
 *       </button>
 *     );
 *   }
 *   ```
 *
 * @example Logout optimiste (dans un hook)
 *   ```tsx
 *   'use client';
 *   export function useLogout() {
 *     const { clearSession } = useAuth();
 *     const queryClient = useQueryClient();
 *     const router = useRouter();
 *     return useMutation({
 *       mutationFn: () => authApi.logout(),
 *       onSettled: () => {
 *         queryClient.clear();
 *         clearSession();
 *         router.push('/login');
 *       },
 *     });
 *   }
 *   ```
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (ctx === null) {
    throw new Error(
      'useAuth() must be used within an <AuthProvider>. ' +
        'Wrap your component tree in <AppProviders> or <AuthProvider> ' +
        '(usually done in app/[locale]/layout.tsx).',
    );
  }
  return ctx;
}
