/**
 * Rôle : Hook `useMutation` pour **login générique** ET **login
 * org-scoped** — orchestre l'appel BFF + le state client + le MFA
 * handoff. Gère 3 branches :
 *
 *   1. **Succès — pas de MFA (200)** :
 *        a. Cookie `guc_session` posé par le BFF (`Set-Cookie`).
 *        b. `setSession({ user, organizations: [], expiresAt })` —
 *           OPTIMISTE, user visible immédiatement
 *           (`useAuth().isAuthenticated`) et timer de refresh armé.
 *        c. `setQueryData(authKeys.me(), data.user)` — cache profil
 *           chaud (aucun refetch).
 *        d. **Fetch bloquant** de la session complète
 *           (`authApi.me()` + `authApi.myOrganizations()` en
 *           parallèle) → `setSession({ user, organizations, expiresAt })`
 *           avec les vraies orgs et l'expiration renvoyée par login →
 *           **ZÉRO FLASH `organizations: []`**.
 *        e. Redirect : `/me/organizations` si `needsOnboarding === true`,
 *           sinon `/`.
 *        f. `router.refresh()` — sync RSC finale (header serveur,
 *           Server Components qui appellent `getSession()`).
 *
 *   2. **MFA requise (401 `auth.mfa_required`)** :
 *        - le backend a émis un `challengeToken` (HMAC signé, TTL 5 min)
 *          SANS poser de cookie (pas de session créée) ;
 *        - PAS de `setSession` (pas encore authentifié) ;
 *        - redirect vers `/mfa?token=<challengeToken>` ;
 *        - le hook `use-mfa-challenge` prend le relais pour l'étape 2.
 *
 *   3. **Erreur backend (401 invalid_credentials, 403 locked, 400…)** :
 *        - `options.onError?.(err)` — le composant appelant affiche un
 *          toast ;
 *        - pas de redirect (l'utilisateur reste sur le formulaire).
 *
 * ⚠️ **Fetch bloquant — tradeoff UX/latence** :
 *      - AVANT : `setSession({ user, organizations: [] })` +
 *        `router.refresh()` en arrière-plan → flash d'une frame avec
 *        `organizations[0] === undefined` sur la destination.
 *      - APRÈS (cette version) : on attend `authApi.me()` +
 *        `authApi.myOrganizations()` (~50-150ms warm backend) avant
 *        de naviguer → la destination voit immédiatement les vraies
 *        orgs, pas de flash.
 *      - Le `router.refresh()` reste obligatoire pour les Server
 *        Components (header RSC, layouts serveur). Mais il devient
 *        une simple confirmation (les données sont déjà à jour côté
 *        client via `setSession`).
 *
 * ⚠️ **Échec du fetch post-login (best-effort)** — si
 *    `authApi.me()` / `authApi.myOrganizations()` échoue (réseau
 *    blip, 500 transitoire), on **continue** avec la session
 *    optimiste (`organizations: []`) et on laisse `router.refresh()`
 *    corriger via le RSC. Sinon on bloquerait le login sur une
 *    erreur secondaire → mauvaise UX. Le cookie est déjà posé, le
 *    user EST authentifié.
 *
 * ⚠️ **Pas de stockage du mot de passe en mémoire** — une fois le 401
 *    `auth.mfa_required` reçu, le mot de passe n'est PLUS nécessaire :
 *    le `challengeToken` (HMAC signé) prouve que l'étape 1 a réussi.
 *
 * ⚠️ **`setQueryData` vs `invalidateQueries`** — la réponse `login`
 *    contient DÉJÀ `data.user`. `setQueryData` populate sans réseau.
 *    De même, le fetch post-login écrit directement dans
 *    `authKeys.me()` et `meKeys.organizations()` → aucun composant
 *    `useQuery` ne re-fetchera.
 *
 * ⚠️ **`needsOnboarding` — narrow runtime** — champ présent
 *    UNIQUEMENT sur `LoginWithOrganizationResponse`. Sur
 *    `LoginResponse` (générique), il est `undefined`. Le guard `in`
 *    narrow correctement les 2 types sans `?.` ni cast.
 *
 * ⚠️ **Pas de catch sur `NEXT_REDIRECT`** — hook client-side
 *    (`'use client'`), `useRouter().push()`, pas `redirect()`.
 *
 * ⚠️ **`orgSlug` optionnel** — si présent, l'appel BFF va vers
 *    `/api/auth/login/{slug}` et retourne
 *    `LoginWithOrganizationResponse`.
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`, `useQueryClient`)
 *   - `next/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`LoginRequest`, `LoginResponse`,
 *     `LoginWithOrganizationResponse`, `MfaRequiredResponse`,
 *     `MeControllerProfileResponse`, `MyOrganizationsControllerListResponse`)
 *   - `@/features/auth/api/api` (`authApi.*`)
 *   - `@/lib/api/errors` (`ErrorCode`, `getErrorCode`, `getErrorMessage`,
 *     `isApiError`, `toApiError`)
 *   - `@/lib/state/query-keys` (`authKeys.me`, `meKeys.organizations`)
 *   - `@/providers/auth-provider` (`useAuth().setSession`, `.session`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/page.tsx` (login générique)
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx` (login org-scoped)
 *   - `features/auth/flows/login-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine : `0002_identity` (users, user_sessions),
 *   `0024_organization_marketplace` (needsOnboarding, /v1/me/organizations).
 */

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type {
  LoginRequest,
  LoginResponse,
  LoginWithOrganizationResponse,
} from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import { ErrorCode, getErrorCode, getErrorMessage, isApiError, toApiError } from '@/lib/api/errors';
import { authKeys, meKeys } from '@/lib/state/query-keys';
import { useAuth } from '@/providers/auth-provider';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variables de la mutation — body login + `orgSlug` optionnel.
 *
 * ⚠️ **`orgSlug` influe sur 2 choses** :
 *   1. Le path BFF (`/api/auth/login` vs `/api/auth/login/{slug}`).
 *   2. Le shape du body de réponse (`LoginResponse` vs
 *      `LoginWithOrganizationResponse` — superset).
 */
export interface LoginVariables extends LoginRequest {
  /** Slug d'organisation — active le login org-scoped. */
  orgSlug?: string;
}

/**
 * Callbacks optionnels passés par le composant appelant.
 */
export interface UseLoginOptions {
  /** Appelé sur succès, AVANT la redirection. */
  onSuccess?: (data: LoginResponse | LoginWithOrganizationResponse) => void;
  /** Appelé sur erreur, AVANT que le hook ne gère MFA / toast. */
  onError?: (error: unknown) => void;
}

/**
 * Union du body de succès — narrow runtime par `'needsOnboarding' in data`.
 */
type LoginSuccessResponse = LoginResponse | LoginWithOrganizationResponse;

// ════════════════════════════════════════════════════════════════════════════
// HOOK
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de login — orchestre le flow BFF + le state client + le MFA
 * handoff.
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel.
 * @returns `useMutation<LoginSuccessResponse, Error, LoginVariables>`.
 *
 * @example Login générique
 *   ```tsx
 *   'use client';
 *   function LoginForm() {
 *     const login = useLogin();
 *     return (
 *       <form onSubmit={(e) => {
 *         e.preventDefault();
 *         login.mutate({ email, password });
 *       }}>
 *         <input value={email} onChange={(e) => setEmail(e.target.value)} />
 *         <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
 *         <button disabled={login.isPending}>
 *           {login.isPending ? 'Connexion…' : 'Se connecter'}
 *         </button>
 *       </form>
 *     );
 *   }
 *   ```
 *
 * @example Login org-scoped
 *   ```tsx
 *   login.mutate({ email, password, orgSlug: 'acme-cm' });
 *   // → POST /api/auth/login/acme-cm
 *   // → response: LoginWithOrganizationResponse
 *   // → redirect: /me/organizations si needsOnboarding, sinon /
 *   ```
 *
 * @example Succès + feedback contextuel
 *   ```tsx
 *   const login = useLogin({
 *     onSuccess: (data) => {
 *       if ('needsOnboarding' in data && data.needsOnboarding) {
 *         toast.info(`Bienvenue ! Rejoignez ${data.organization.displayName}`);
 *       }
 *     },
 *   });
 *   ```
 */
export function useLogin(options: UseLoginOptions = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setSession } = useAuth();

  return useMutation<LoginSuccessResponse, Error, LoginVariables>({
    // ══════════════════════════════════════════════════════════════════════
    // MUTATION FN — appel BFF via la façade API
    // ══════════════════════════════════════════════════════════════════════

    mutationFn: async ({ orgSlug, ...body }) => {
      // ⚠️ **`authApi` au lieu de `http.post` direct** — centralise les
      //    chemins. Un renommage de route ne touche QUE `routes.ts` + `api.ts`.
      //
      // ⚠️ **Shapes différents** : `login()` → `LoginResponse`,
      //    `loginByOrg()` → `LoginWithOrganizationResponse`. Le hook
      //    expose l'union ; le caller narrow au call site.
      return orgSlug ? authApi.loginByOrg(orgSlug, body) : authApi.login(body);
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON SUCCESS — session optimiste + fetch full session + navigate
    // ══════════════════════════════════════════════════════════════════════

    onSuccess: async (data) => {
      options.onSuccess?.(data);

      // ── 1. OPTIMISTE — `AuthProvider` (user visible immédiatement) ──
      //
      // ⚠️ **`organizations: []`** — les orgs viendront du fetch
      //    ci-dessous (`authApi.myOrganizations()`). `data.session`
      //    fournit immédiatement l'expiration exacte pour programmer
      //    le refresh sans attendre les requêtes secondaires.
      setSession({
        user: data.user,
        organizations: [],
        expiresAt: data.session.expiresAt,
      });

      // ── 2. CACHE profil — `setQueryData` (pas de refetch) ──────────
      //
      // ⚠️ **`setQueryData`** — on a DÉJÀ `data.user` complet.
      //    Écriture directe dans le cache (aucun round-trip réseau).
      queryClient.setQueryData(authKeys.me(), data.user);

      // ── 3. FETCH BLOQUANT — session complète (user + orgs) ─────────
      //
      // ⚠️ **`Promise.all` en parallèle** — gain de latence (~50-150ms
      //    warm backend vs 100-300ms séquentiel).
      //
      // ⚠️ **Try/catch best-effort** — si le fetch échoue (network blip,
      //    500 transitoire, race avec propagation RLS…), on continue
      //    avec la session optimiste. `router.refresh()` (étape 5)
      //    corrigera via le RSC côté serveur. Ne PAS bloquer le login
      //    sur une erreur secondaire : le cookie est déjà posé, le
      //    user EST authentifié.
      try {
        const [me, orgs] = await Promise.all([authApi.me(), authApi.myOrganizations()]);

        const organizations = Array.isArray(orgs.items) ? orgs.items : [];

        // ── 3a. Session complète (orgs + expiration) ───────────────
        //
        // ⚠️ **`setSession` avec `organizations` peuplées** — la
        //    destination (`/` ou `/me/organizations`) verra
        //    `useAuth().organizations` correct dès le premier render.
        //    Aucune frame avec `organizations[0] === undefined`. La
        //    réponse login reste la source de l'expiration de session.
        setSession({
          user: me,
          organizations,
          expiresAt: data.session.expiresAt,
        });

        // ── 3b. Cache fraîche (profile + orgs) ─────────────────────
        //
        // ⚠️ **`setQueryData` sur `meKeys.organizations()`** — les
        //    futurs `useQuery({ queryKey: meKeys.organizations() })`
        //    recevront `orgs` sans réseau (cache chaud).
        queryClient.setQueryData(authKeys.me(), me);
        queryClient.setQueryData(meKeys.organizations(), orgs);
      } catch (err) {
        // Best-effort — log + continue avec la session optimiste.
        // `router.refresh()` re-fetch côté RSC (voir étape 5).
        console.warn('[use-login] post-login session fetch failed (non-fatal)', err);
      }

      // ── 4. Redirect — `needsOnboarding` (org-scoped uniquement) ────
      //
      // ⚠️ **`'needsOnboarding' in data`** — champ présent UNIQUEMENT
      //    sur `LoginWithOrganizationResponse`. Sur `LoginResponse`
      //    (générique), il est `undefined`. Guard `in` narrow.
      //
      // ⚠️ **`/me/organizations`** — cas `needsOnboarding` : user
      //    authentifié mais ni staff ni client de l'org ciblée. Le
      //    frontend lui propose de rejoindre via
      //    `POST /v1/me/business-parties/join` (endpoint à venir).
      //
      // ⚠️ **`/`** — cas standard : le layout
      //    `app/[locale]/(app)/o/[organizationId]/layout.tsx` redirige
      //    vers l'org active (via `getSession()` + préférence
      //    `user_sessions.organization_id` ou fallback 1ʳᵉ org).
      const needsOnboarding = 'needsOnboarding' in data && data.needsOnboarding === true;

      if (needsOnboarding) {
        router.push('/me/organizations');
      } else {
        router.push('/');
      }

      // ── 5. SYNC SSR — `router.refresh()` (RSC re-render) ──────────
      //
      // ⚠️ **Pourquoi `refresh()` après `push()`** — `push()` change
      //    l'URL et déclenche le render du RSC destination. `refresh()`
      //    force en plus le re-render du layout serveur qui contient
      //    `<AppProviders initialSession={...}>` → `getSession()` re-fetch
      //    côté serveur → `initialSession` prop change → `AuthProvider.useEffect`
      //    propage (confirme la session optimiste qu'on a déjà set).
      //
      // ⚠️ **Ordre** — `push` puis `refresh` (pas l'inverse). `refresh`
      //    sur l'URL destination est le comportement voulu.
      router.refresh();
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON ERROR — MFA handoff OU toast
    // ══════════════════════════════════════════════════════════════════════

    onError: (raw) => {
      const err = toApiError(raw);

      // ── Cas 1 — MFA requise (401 `auth.mfa_required`) ───────────────
      //
      // ⚠️ **PAS de `setSession`** — aucune session créée. Le
      //    `challengeToken` (HMAC signé) prouve que l'étape 1 a réussi,
      //    mais l'utilisateur n'est PAS authentifié tant que le 2ᵉ
      //    facteur n'est pas validé.
      if (getErrorCode(err) === ErrorCode.AUTH_MFA_REQUIRED) {
        const token = isApiError(err) ? err.problem.challengeToken : undefined;

        // Fail-safe : si le backend a oublié le token (bug), on
        // affiche une erreur générique au lieu de rediriger vers
        // une page MFA inutilisable.
        if (!token) {
          options.onError?.(err);
          console.error('[use-login] 401 auth.mfa_required sans challengeToken', err);
          return;
        }

        // ⚠️ **Redirect `/mfa?token=...`** — token en query string
        //    (visible URL mais signé HMAC → non-forgeable, TTL 5 min).
        //    Le hook `use-mfa-challenge` consomme ce token.
        options.onError?.(err);
        router.push(`/mfa?token=${encodeURIComponent(token)}`);
        return;
      }

      // ── Cas 2 — autre erreur (401 invalid_credentials, 403… ) ──────
      //
      // ⚠️ **Pas de redirect** — l'utilisateur reste sur le formulaire
      //    avec son email (mais pas son mot de passe) préservé. Le
      //    composant appelant affiche un toast via `options.onError`.
      options.onError?.(err);
      console.warn('[use-login] erreur:', getErrorMessage(err));
    },
  });
}
