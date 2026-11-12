/**
 * Rôle : Hook `useMutation` pour **`POST /api/auth/logout`** — orchestre
 * le logout complet côté client :
 *
 *   1. **Appel réseau** — `authApi.logout()` (BFF `/api/auth/logout`
 *      → backend `/v1/auth/logout`, révoque la session serveur +
 *      efface le cookie via `Set-Cookie: maxAge=0`).
 *
 *   2. **Cleanup local (onSettled — succès OU erreur)** :
 *      a. `queryClient.clear()` — vide TOUT le cache TanStack Query
 *         (profil, sessions, devices, factures, écritures, etc.).
 *         Sans ça, le prochain utilisateur verrait les données du
 *         précédent (fuite entre comptes).
 *      b. `clearSession()` — reset le contexte `AuthProvider`
 *         (`user: null`, `organizations: []`, `isAuthenticated: false`).
 *      c. `router.push('/login')` — navigation client-side vers la
 *         page de login.
 *      d. `router.refresh()` — force Next.js à re-render les Server
 *         Components (le cookie est effacé, donc `getSession()` au
 *         prochain render du layout renvoie `null`).
 *
 * ⚠️ **`onSettled` (pas `onSuccess`)** — même si l'appel réseau échoue
 *    (timeout, 502, réseau), on force le logout côté client :
 *      - Le token est peut-être déjà mort côté backend (expiré) ;
 *      - L'utilisateur a explicitement cliqué "Déconnexion" — le
 *        laisser "connecté" serait pire UX qu'un logout partiel ;
 *      - Le cookie sera effacé par le navigateur à la prochaine
 *        navigation vers `/login` (le BFF clear-cookie est idempotent).
 *
 * ⚠️ **`queryClient.clear()` (pas `invalidateQueries`)** —
 *    `invalidateQueries` marque les queries comme "stale" et les
 *    refetch au prochain render. Mais après logout, on ne VEUT PAS
 *    refetch (401 sur toutes les requêtes protégées → cascade
 *    d'erreurs + flash). `clear()` supprime tout immédiatement
 *    (état vide = pas de fetch inutile).
 *
 * ⚠️ **`router.push` + `router.refresh` — les deux sont nécessaires** :
 *      - `push('/login')` — change l'URL et rend la page `/login`
 *        (Server Component qui vérifie `getSession()` → null, affiche
 *        le formulaire) ;
 *      - `refresh()` — force le re-render du LAYOUT serveur (qui
 *        contient `<AppProviders initialSession={...}>`). Sans
 *        `refresh`, `initialSession` resterait la valeur d'avant
 *        logout dans le cache RSC.
 *
 * ⚠️ **`authApi.logout()` accepte un body optionnel** `{ reason? }`
 *    (journalisé dans `user_sessions.revocation_reason` pour l'audit).
 *    Par défaut, le hook n'envoie PAS de body (reason = null, cas
 *    normal "user clicked logout"). Pour un logout forcé (admin
 *    kick, session compromise), passer `{ reason: 'admin_revoked' }`.
 *
 * ⚠️ **Pas d'invalidation de `authKeys.me()` ici** — `queryClient.clear()`
 *    vide déjà TOUT le cache, y compris `authKeys.me()`. Invalider
 *    en plus serait redondant (et déclencherait un refetch inutile
 *    si une `useQuery({ queryKey: authKeys.me() })` est montée
 *    pendant le logout).
 *
 * ⚠️ **Pas de `setSession(null)` — c'est `clearSession()`** — les
 *    deux méthodes de `AuthProvider` font la même chose
 *    (`setSessionState(null)`), mais `clearSession()` est l'API
 *    sémantique pour le logout. Un futur refactor pourrait ajouter
 *    du logging ou un broadcast dans `clearSession()`.
 *
 * ⚠️ **`AuthProvider` DOIT être monté** — `useAuth().clearSession`
 *    throw si le hook est appelé hors `<AuthProvider>`. Le logout
 *    étant réservé aux pages authentifiées, le provider est toujours
 *    présent. Cas d'erreur = bug de composition, pas un cas runtime.
 *
 * ⚠️ **Type de retour** — l'objet `{ logout, logoutAsync, isPending,
 *    error }` :
 *      - `logout` — `mutation.mutate()` (fire-and-forget, void) ;
 *      - `logoutAsync` — `mutation.mutateAsync()` (Promise, pour
 *        `try/catch` dans un handler async) ;
 *      - `isPending` — booléen pour `disabled` sur le bouton ;
 *      - `error` — `ApiError | null` si le caller veut afficher un
 *        toast (rare — le logout force toujours la sortie).
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`, `useQueryClient`)
 *   - `next/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`LogoutRequest`, `LogoutResponse`)
 *   - `@/features/auth/api/api` (`authApi.logout`)
 *   - `@/providers/auth-provider` (`useAuth().clearSession`)
 *
 * Utilisé par :
 *   - `features/auth/flows/logout-flow.tsx` — bouton "Déconnexion"
 *   - `components/layout/user-menu.tsx` — item "Se déconnecter"
 *   - `features/auth/hooks/auth/use-refresh.ts` — logout forcé sur
 *     401 définitif (optionnel — actuellement le refresh hook
 *     redirige seulement vers `/login`)
 *
 * Migration d'origine : `0002_identity` (user_sessions.revoked_at,
 *   revocation_reason).
 */

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@/i18n/navigation';

import type { LogoutRequest, LogoutResponse } from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import { useAuth } from '@/providers/auth-provider';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variables optionnelles de la mutation — `{ reason? }` pour l'audit
 * trail (`user_sessions.revocation_reason`).
 *
 * ⚠️ **`undefined` = pas de body** — `authApi.logout(undefined)`
 *    produit un POST sans body (`Content-Length: 0`, pas de
 *    `Content-Type`). C'est le cas normal "user clicked logout".
 *    Pour un logout forcé, passer `{ reason: 'admin_revoked' }` ou
 *    `{ reason: 'session_compromised' }`.
 */
export type LogoutVariables = LogoutRequest | undefined;

/**
 * Résultat du hook — mutation + raccourcis pour l'UI.
 */
export interface UseLogoutResult {
  /** Déclenche le logout (fire-and-forget). */
  logout: (variables?: LogoutVariables) => void;
  /** Déclenche le logout (Promise — pour `try/catch`). */
  logoutAsync: (variables?: LogoutVariables) => Promise<LogoutResponse>;
  /** `true` pendant l'appel réseau. */
  isPending: boolean;
  /** Erreur backend/network si l'appel a échoué (rare — logouts forcés). */
  error: Error | null;
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de logout — orchestre l'appel BFF + le cleanup client complet.
 *
 * @returns `{ logout, logoutAsync, isPending, error }`.
 *
 * @example Bouton "Déconnexion" simple
 *   ```tsx
 *   'use client';
 *   function LogoutButton() {
 *     const { logout, isPending } = useLogout();
 *     return (
 *       <button onClick={() => logout()} disabled={isPending}>
 *         {isPending ? 'Déconnexion…' : 'Se déconnecter'}
 *       </button>
 *     );
 *   }
 *   ```
 *
 * @example Logout forcé avec raison d'audit
 *   ```tsx
 *   const { logoutAsync } = useLogout();
 *   async function handleAdminKick() {
 *     try {
 *       await logoutAsync({ reason: 'admin_revoked' });
 *     } catch {
 *       // onSettled a déjà forcé le logout côté client — rien à faire
 *     }
 *   }
 *   ```
 *
 * @example Bouton avec état loading + gestion erreur
 *   ```tsx
 *   const { logout, isPending, error } = useLogout();
 *   return (
 *     <>
 *       <button onClick={() => logout()} disabled={isPending}>
 *         {isPending ? 'Déconnexion…' : 'Se déconnecter'}
 *       </button>
 *       {error && <p className="text-xs text-amber-600">
 *         Déconnexion partielle — vous serez redirigé au prochain refresh.
 *       </p>}
 *     </>
 *   );
 *   ```
 */
export function useLogout(): UseLogoutResult {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { clearSession } = useAuth();

  const mutation = useMutation<LogoutResponse, Error, LogoutVariables>({
    // ⚠️ **`authApi.logout` au lieu de `http.post` direct** — centralise
    //    le path (`BFF.auth.logout`) dans `api.ts`. Un renommage de
    //    route ne touche QUE `routes.ts` + `api.ts`.
    mutationFn: (variables) => authApi.logout(variables),

    // ⚠️ **`onSettled` = runs on success AND error** — on force le
    //    logout côté client même si le backend est injoignable. Le
    //    cookie sera effacé par le navigateur à la prochaine
    //    navigation vers `/login` (le BFF clear-cookie est idempotent).
    onSettled: () => {
      // ── 1. Wipe TanStack Query — pas de fuite entre comptes ────────
      //
      // ⚠️ **`clear()` (pas `invalidateQueries`)** — on ne veut PAS
      //    refetch après logout (401 sur toutes les requêtes
      //    protégées → cascade d'erreurs + flash). `clear()` supprime
      //    tout immédiatement (état vide = pas de fetch inutile).
      queryClient.clear();

      // ── 2. Reset `AuthProvider` (user: null, orgs: [], isAuth: false)
      //
      // ⚠️ **`clearSession()`** — méthode sémantique de `AuthProvider`.
      //    Équivalent à `setSession(null)` mais permet une future
      //    évolution (logging, broadcast multi-onglets) sans casser
      //    le call site.
      clearSession();

      // ── 3. Navigation vers `/login` ────────────────────────────────
      //
      // ⚠️ **`push('/login')`** — change l'URL et rend la page login
      //    (Server Component qui vérifie `getSession()` → null,
      //    affiche le formulaire).
      router.push('/login');

      // ── 4. Sync RSC — force re-render du layout serveur ────────────
      //
      // ⚠️ **`refresh()`** — sans lui, `initialSession` resterait la
      //    valeur d'avant logout dans le cache RSC. Après `refresh()`,
      //    le layout serveur re-render avec `getSession()` → null →
      //    `<AppProviders initialSession={null}>` → `AuthProvider`
      //    re-confirme `null` (cohérence client/serveur).
      router.refresh();
    },
  });

  return {
    logout: mutation.mutate,
    logoutAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
