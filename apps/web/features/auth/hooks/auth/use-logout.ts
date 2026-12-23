/**
 * Rôle : Hook `useMutation` pour **`POST /api/auth/logout`** — orchestre
 * le logout complet côté client :
 *
 *   1. **Navigation vers `/logout`** — l'écran de transition orchestre le
 *      nettoyage client après son montage, afin d'éviter de montrer les
 *      loaders de l'espace authentifié pendant le changement de route.
 *   2. **Appel réseau** — `authApi.logout()` (BFF `/api/auth/logout`
 *      → backend `/v1/auth/logout`, révoque la session serveur +
 *      efface le cookie via `Set-Cookie: maxAge=0`).
 *   3. **Résultat de la révocation** — transmis en mémoire à usage unique,
 *      sans état dans l'URL; une visite directe de `/logout` est redirigée.
 *
 * ⚠️ **Nettoyage après navigation** — `/logout` vide le cache React Query
 *    et le contexte d'authentification après son montage. Le layout
 *    authentifié reste ainsi intact pendant la navigation vers cet écran.
 *
 * ⚠️ **`onSettled` (pas `onSuccess`)** — le résultat de la révocation est
 *    publié en cas de succès comme d'erreur. Si le backend ne confirme pas
 *    la révocation, `/logout` garde l'écran visible et propose une nouvelle
 *    tentative.
 *
 * ⚠️ **Pas de `router.refresh()`** — cette méthode relancerait les fetches
 *    du segment courant. Le remplacement par `/logout` démonte le layout
 *    authentifié et conserve les providers racine pendant la transition.
 *
 * ⚠️ **`authApi.logout()` accepte un body optionnel** `{ reason? }`
 *    (journalisé dans `user_sessions.revocation_reason` pour l'audit).
 *    Par défaut, le hook n'envoie PAS de body (reason = null, cas
 *    normal "user clicked logout"). Pour un logout forcé (admin
 *    kick, session compromise), passer `{ reason: 'admin_revoked' }`.
 *
 * ⚠️ **`AuthProvider` DOIT être monté** — `useAuth().session` détermine
 *    la destination de connexion de retour. Le provider est présent dans
 *    les layouts authentifié et auth.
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
 *   - `@tanstack/react-query` (`useMutation`)
 *   - `@/i18n/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`LogoutRequest`, `LogoutResponse`)
 *   - `@/features/auth/api/api` (`authApi.logout`)
 *   - `@/providers/auth-provider` (`useAuth().session`)
 *
 * Utilisé par :
 *   - `features/auth/flows/logout-flow.tsx` — bouton "Déconnexion"
 *   - `components/layout/user-menu.tsx` — item "Se déconnecter"
 *   - `features/auth/hooks/auth/use-refresh.ts` — le refresh conserve
 *     sa redirection dédiée lorsque la session expire.
 *
 * Migration d'origine : `0002_identity` (user_sessions.revoked_at,
 *   revocation_reason).
 */

'use client';

import { useMutation } from '@tanstack/react-query';
import { useRouter } from '@/i18n/navigation';

import type { LogoutRequest, LogoutResponse } from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import { getLogoutReturnTo, publishLogoutTransition } from '@/features/auth/lib/logout-transition';
import { isApiError } from '@/lib/api/errors';
import { authPaths } from '@/lib/constants/routes';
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
export type LogoutVariables =
  | (LogoutRequest & {
      /** Localized-router destination after logout; never sent to the API. */
      returnTo?: string;
    })
  | undefined;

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
 * Hook de logout — orchestre l'appel BFF et la navigation vers l'écran dédié.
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
 *       // L'écran /logout conserve l'état et propose une nouvelle tentative.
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
 *         La révocation n'a pas été confirmée. L'écran `/logout` propose
 *         une nouvelle tentative.
 *       </p>}
 *     </>
 *   );
 *   ```
 */
export function useLogout(): UseLogoutResult {
  const router = useRouter();
  const { session } = useAuth();

  const activeOrganization = session?.organizations.find(
    (organization) => organization.id === session.currentOrganizationId,
  );
  const scopedReturnTo =
    activeOrganization?.slug &&
    (activeOrganization.kind === 'customer' || activeOrganization.kind === 'supplier')
      ? authPaths.loginByOrg(activeOrganization.slug)
      : authPaths.login;
  const returnTo = session ? scopedReturnTo : getLogoutReturnTo();

  const mutation = useMutation<LogoutResponse, Error, LogoutVariables>({
    // ⚠️ **`authApi.logout` au lieu de `http.post` direct** — centralise
    //    le path (`BFF.auth.logout`) dans `api.ts`. Un renommage de
    //    route ne touche QUE `routes.ts` + `api.ts`.
    mutationFn: (variables) => {
      const { returnTo: _returnTo, ...body } = variables ?? {};
      return authApi.logout(Object.keys(body).length > 0 ? body : undefined);
    },

    onMutate: (variables) => {
      const target = variables?.returnTo ?? returnTo;
      publishLogoutTransition({ failed: false, pending: true, returnTo: target });
      router.replace(authPaths.logout);
    },

    // ⚠️ **`onSettled` = runs on success AND error** — une erreur réseau
    //    affiche une route de reprise puisque le cookie peut encore être
    //    valide côté serveur. Le nettoyage local est effectué par l'écran
    //    `/logout` après son montage.
    onSettled: (_data, error) => {
      const logoutCouldNotBeConfirmed = Boolean(
        error && !(isApiError(error) && error.status === 401),
      );
      publishLogoutTransition({
        failed: logoutCouldNotBeConfirmed,
        pending: false,
        returnTo,
      });
    },
  });

  return {
    logout: mutation.mutate,
    logoutAsync: mutation.mutateAsync,
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
