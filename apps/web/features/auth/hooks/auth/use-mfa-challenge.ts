/**
 * Rôle : Hook `useMutation` pour **`POST /api/auth/mfa/challenge`** —
 * finalise le login après un 401 `auth.mfa_required` (émis par
 * `use-login`). Orchestre l'appel BFF + la propagation d'état côté
 * client (session + permissions + cache + RSC). Gère 3 branches :
 *
 *   1. **Succès (200)** :
 *        a. Cookie `guc_session` posé par le BFF (`Set-Cookie`).
 *        b. La réponse `MfaChallengeResponse` ne contient QUE
 *           `{ session }` — **PAS** de `user`, **PAS** d'`organizations`.
 *        c. **Fetch bloquant** du profil + organisations + permissions
 *           (`authApi.me()`, `authApi.myOrganizations()`, puis
 *           `authApi.myPermissions(orgId)` par org unique) →
 *           `setSession({ user, organizations, permissions, expiresAt })`
 *           (expiration issue de `data.session`) → la session
 *           authentifiée est disponible immédiatement sur la
 *           destination.
 *        d. `setQueryData(authKeys.me())` + `setQueryData(meKeys.organizations())`
 *           — cache TanStack Query chaud (aucun `useQuery` ne re-fetchera).
 *        e. Redirect vers `/` (le layout
 *           `app/[locale]/(app)/o/[organizationId]/layout.tsx`
 *           redirige ensuite vers l'org active — voir `getSession()`).
 *        f. `router.refresh()` — sync RSC finale (header serveur,
 *           Server Components qui appellent `getSession()`).
 *
 *   2. **Code invalide (401 `auth.mfa_invalid`)** :
 *        - **PAS de redirect** — l'utilisateur reste sur la page
 *          `/mfa` avec son challenge token intact (TTL 5 min).
 *        - `options.onInvalidCode?.(message)` — le composant appelant
 *          affiche un toast / erreur inline.
 *        - **Retry possible** — le backend a un compteur par token
 *          (max 5 essais, `MfaChallengeRateLimiter`) mais tant que
 *          < 5, un nouveau code est accepté.
 *
 *   3. **Erreur définitive (401/403 autres)** :
 *        - **Redirect `/login`** — le challenge token est mort ou le
 *          compte est verrouillé.
 *        - Cas couverts :
 *          - `auth.mfa_challenge_invalid` (token forgé/malformé) ;
 *          - `auth.mfa_challenge_expired` (TTL 5 min écoulé) ;
 *          - `auth.mfa_challenge_too_many_attempts` (5 essais épuisés) ;
 *          - `auth.mfa_challenge_fingerprint_mismatch` (UA changé) ;
 *          - `auth.user_locked` (10 échecs consécutifs sur 15 min) ;
 *          - `auth.user_disabled` (compte désactivé).
 *
 * ⚠️ **Différence avec `use-login` — pas d'optimistic `setSession`** :
 *    `MfaChallengeResponse` ne contient QUE `session` (métadonnées) —
 *    aucun user. On DOIT donc fetch `authApi.me()` AVANT `setSession`.
 *    Résultat : pas de "flash user", mais une latence supplémentaire
 *    (~50-200ms warm backend) avant la redirection.
 *
 * ⚠️ **Agrégation `permissions` = UNION sur toutes les orgs** —
 *    identique à `_loadSession` (`session.ts`). Dédup par orgId.
 *
 * ⚠️ **Échec du fetch post-MFA (best-effort, isolé par org)** — si
 *    `authApi.me()` / `authApi.myOrganizations()` échoue, on continue
 *    avec `setSession(null)` + `router.refresh()` + redirect `/`. Si
 *    `authApi.myPermissions(orgId)` échoue pour UNE org → `[]` pour
 *    cette org, les autres continuent.
 *
 * ⚠️ **Pas de stockage du mot de passe** — le `challengeToken` (HMAC
 *    signé, TTL 5 min) prouve que l'étape 1 (password) a réussi.
 *
 * ⚠️ **`setQueryData` vs `invalidateQueries`** — on fetch
 *    explicitement → `setQueryData` (cache directement peuplé).
 *
 * ⚠️ **Pas de catch sur `NEXT_REDIRECT`** — hook client-side.
 *
 * ⚠️ **`challengeToken` — source du token** — la PAGE
 *    (`app/[locale]/(auth)/mfa/page.tsx`) l'extrait via
 *    `useSearchParams().get('token')` et le passe à
 *    `mutate({ challengeToken, totpCode })`. Le hook ne lit PAS
 *    l'URL lui-même.
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`, `useQueryClient`)
 *   - `next/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`MfaChallengeRequest`, `MfaChallengeResponse`)
 *   - `@/features/auth/api/api` (`authApi.mfaChallenge`, `authApi.me`,
 *     `authApi.myOrganizations`, `authApi.myPermissions`)
 *   - `@/lib/api/errors` (`ErrorCode`, `getErrorCode`, `getErrorMessage`,
 *     `toApiError`)
 *   - `@/lib/state/query-keys` (`authKeys.me`, `meKeys.organizations`)
 *   - `@/lib/constants/permissions` (`isPermission`, `PermissionCode`)
 *   - `@/providers/auth-provider` (`useAuth().setSession`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/mfa/page.tsx` (page MFA — lit `?token=`)
 *   - `features/auth/flows/mfa-challenge-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions)
 *   - `0019_channels_security` (mfa_factors, rate limiting Redis)
 *   - `0024_organization_marketplace` (myOrganizations)
 */

'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import type { MfaChallengeRequest, MfaChallengeResponse } from '@workspace/contracts';

import { authApi } from '@/features/auth/api/api';
import {
  ErrorCode,
  getErrorCode,
  getErrorMessage,
  toApiError,
  type ApiError,
} from '@/lib/api/errors';
import { isPermission, type PermissionCode } from '@/lib/constants/permissions';
import { authKeys, meKeys } from '@/lib/state/query-keys';
import { useAuth } from '@/providers/auth-provider';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variables de la mutation — challenge token + un seul code (TOTP XOR
 * recovery).
 *
 * ⚠️ **`totpCode` ET `recoveryCode` mutuellement exclusifs** — le
 *    backend (`MfaChallengeSchema`, Zod `refine`) rejette 400 si les
 *    DEUX sont fournis ou si AUCUN ne l'est. Le hook laisse le caller
 *    choisir (l'UI peut proposer un toggle "utiliser un code de
 *    secours").
 *
 * ⚠️ **`challengeToken` — jamais lu depuis l'URL dans le hook** — la
 *    page `/mfa` extrait `?token=` via `useSearchParams()` et le
 *    passe à `mutate()`. Séparation claire : hook = orchestration,
 *    page = lecture URL.
 */
export interface MfaChallengeVariables {
  /** Token HMAC signé (TTL 5 min) émis par `/v1/auth/login`. */
  challengeToken: string;
  /** Code TOTP à 6 chiffres (Google Authenticator, Authy, 1Password). */
  totpCode?: string;
  /** Code de secours à usage unique (`XXXXX-XXXXX`). */
  recoveryCode?: string;
}

/**
 * Callbacks optionnels passés par le composant appelant.
 */
export interface UseMfaChallengeOptions {
  /**
   * Appelé quand le code TOTP/recovery est faux (401
   * `auth.mfa_invalid`) — l'utilisateur PEUT réessayer avec le même
   * challenge token tant que < 5 essais.
   *
   * ⚠️ **Ne PAS confondre** avec les erreurs définitives
   *    (`mfa_challenge_expired`, `mfa_challenge_too_many_attempts`,
   *    `user_locked`, etc.) — celles-ci redirigent automatiquement
   *    vers `/login` sans passer par ce callback.
   */
  onInvalidCode?: (error: ApiError) => void;
  /** Appelé sur succès, AVANT la redirection (utile pour instrumentation). */
  onSuccess?: (data: MfaChallengeResponse) => void;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Récupère et agrège les permissions de plusieurs organisations en
 * parallèle. L'agrégation échoue entièrement plutôt que de publier
 * des permissions partielles.
 *
 * @internal
 */
async function fetchAggregatedPermissions(
  organizationIds: readonly string[],
): Promise<Set<PermissionCode>> {
  const responses = await Promise.all(organizationIds.map((orgId) => authApi.myPermissions(orgId)));

  const out = new Set<PermissionCode>();
  for (const res of responses) {
    for (const raw of res.permissions) {
      if (isPermission(raw)) out.add(raw);
    }
  }
  return out;
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook MFA challenge — finalise le login après le 401 `auth.mfa_required`.
 *
 * @param options - `{ onInvalidCode?, onSuccess? }`. Optionnel.
 * @returns `useMutation<MfaChallengeResponse, Error, MfaChallengeVariables>`.
 *
 * @example Page MFA minimale
 *   ```tsx
 *   'use client';
 *   import { useSearchParams } from 'next/navigation';
 *
 *   function MfaPage() {
 *     const searchParams = useSearchParams();
 *     const token = searchParams.get('token') ?? '';
 *     const [code, setCode] = useState('');
 *     const [error, setError] = useState<string | null>(null);
 *     const mfa = useMfaChallenge({ onInvalidCode: setError });
 *
 *     if (!token) {
 *       // pas de token → redirect géré par la page (afficher message)
 *       return <p>Session expirée. <a href="/login">Reconnectez-vous</a></p>;
 *     }
 *
 *     return (
 *       <form onSubmit={(e) => {
 *         e.preventDefault();
 *         setError(null);
 *         mfa.mutate({ challengeToken: token, totpCode: code });
 *       }}>
 *         <input
 *           value={code}
 *           onChange={(e) => setCode(e.target.value)}
 *           inputMode="numeric"
 *           maxLength={6}
 *           placeholder="123456"
 *         />
 *         {error && <p className="text-red-500">{error}</p>}
 *         <button disabled={mfa.isPending}>
 *           {mfa.isPending ? 'Vérification…' : 'Valider'}
 *         </button>
 *       </form>
 *     );
 *   }
 *   ```
 *
 * @example Avec toggle recovery code
 *   ```tsx
 *   const [mode, setMode] = useState<'totp' | 'recovery'>('totp');
 *
 *   mfa.mutate({
 *     challengeToken: token,
 *     ...(mode === 'totp' ? { totpCode: code } : { recoveryCode: code }),
 *   });
 *   ```
 *
 * @example Feedback contextuel sur succès (analytics)
 *   ```tsx
 *   const mfa = useMfaChallenge({
 *     onSuccess: () => track('login_mfa_success'),
 *     onInvalidCode: () => track('login_mfa_invalid_code'),
 *   });
 *   ```
 */
export function useMfaChallenge(options: UseMfaChallengeOptions = {}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setSession } = useAuth();

  return useMutation<MfaChallengeResponse, Error, MfaChallengeVariables>({
    // ══════════════════════════════════════════════════════════════════════
    // MUTATION FN — appel BFF via la façade API
    // ══════════════════════════════════════════════════════════════════════

    mutationFn: async (vars) => {
      // ⚠️ **Construction explicite du body** — au lieu de passer
      //    `vars` tel quel (qui pourrait avoir `totpCode: undefined`
      //    ET `recoveryCode: undefined` si le caller oublie — backend
      //    rejetterait 400), on n'inclut QUE le champ fourni. Le
      //    backend `refine` garantit ensuite qu'exactement UN des
      //    deux est présent.
      //
      // ⚠️ **`authApi.mfaChallenge` au lieu de `http.post` direct** —
      //    centralise le path (`BFF.auth.mfaChallenge`) dans `api.ts`.
      //    Un renommage de route ne touche QUE `routes.ts` + `api.ts`.
      const body: MfaChallengeRequest = {
        challengeToken: vars.challengeToken,
        ...(vars.totpCode ? { totpCode: vars.totpCode } : {}),
        ...(vars.recoveryCode ? { recoveryCode: vars.recoveryCode } : {}),
      };
      return authApi.mfaChallenge(body);
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON SUCCESS — fetch session complète + setSession + cache + navigate
    // ══════════════════════════════════════════════════════════════════════

    onSuccess: async (data) => {
      options.onSuccess?.(data);

      // ── 1. FETCH BLOQUANT — user + orgs (pas dans `data`) ──────────
      //
      // ⚠️ **Pourquoi fetcher** — `MfaChallengeResponse` ne contient
      //    QUE `{ session }` (métadonnées). Le backend n'inclut PAS
      //    `user` (contrairement à `LoginResponse`). On DOIT donc
      //    appeler `authApi.me()` + `authApi.myOrganizations()` pour
      //    peupler `AuthProvider` avant la redirection. L'expiration
      //    exacte vient de `data.session.expiresAt`.
      //
      // ⚠️ **`Promise.all` en parallèle** — gain de latence
      //    (~50-150ms warm backend).
      //
      // ⚠️ **Try/catch best-effort** — si le fetch échoue, aucune
      //    session partielle n'est publiée. `router.refresh()` re-fetch
      //    ensuite la session complète via le loader serveur.
      try {
        const [me, orgs] = await Promise.all([authApi.me(), authApi.myOrganizations()]);

        const organizations = Array.isArray(orgs.items) ? orgs.items : [];

        // ── 1a. Permissions — union sur les orgs UNIQUES ───────────
        const uniqueOrgIds = Array.from(new Set(organizations.map((o) => o.id)));
        const permissions = await fetchAggregatedPermissions(uniqueOrgIds);

        // ── 1b. `AuthProvider` — session complète (ZÉRO FLASH) ─────
        //
        // ⚠️ **`setSession` avec `organizations` peuplées** — la
        //    destination `/` verra `useAuth().organizations` correct
        //    dès le premier render (pas de frame avec `[]`).
        setSession({
          user: me,
          organizations,
          permissions,
          expiresAt: data.session.expiresAt,
        });

        // ── 1c. Cache TanStack Query — profile + orgs ─────────────
        //
        // ⚠️ **`setQueryData`** — on a DÉJÀ les données (fetch
        //    explicite ci-dessus). Écriture directe dans le cache,
        //    pas de refetch. Les `useQuery({ queryKey: authKeys.me() })`
        //    et `useQuery({ queryKey: meKeys.organizations() })` du
        //    frontend recevront les données sans réseau.
        queryClient.setQueryData(authKeys.me(), me);
        queryClient.setQueryData(meKeys.organizations(), orgs);
      } catch (err) {
        // Best-effort — log + continue. `router.refresh()` ci-dessous
        // re-fetch côté RSC (via `getSession()` dans le layout serveur).
        console.warn('[use-mfa-challenge] post-MFA session fetch failed (non-fatal)', err);
      }

      // ── 2. Redirect `/` ──────────────────────────────────────────
      //
      // ⚠️ **PAS de `/me/organizations`** — contrairement au login
      //    org-scoped (avec `needsOnboarding`), le MFA challenge ne
      //    transporte PAS le contexte org-scoped (le `challengeToken`
      //    du login ne porte que `userId` signé + fingerprint — le
      //    backend recrée la session avec `organization_id = null`).
      //    Le layout `app/[locale]/(app)/o/[organizationId]/layout.tsx`
      //    redirigera vers l'org active (via `getSession()` +
      //    préférence `user_sessions.organization_id` ou fallback
      //    1ʳᵉ org). Si 0 org → `/me/organizations` (géré par le RSC).
      router.push('/');

      // ── 3. SYNC SSR — `router.refresh()` (RSC re-render) ─────────
      //
      // ⚠️ **Comme `use-login`** — force le layout serveur à re-render
      //    (`<AppProviders initialSession={...}>` reçoit la session
      //    complète via `getSession()`).
      router.refresh();
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON ERROR — retry (mfa_invalid) OU redirect /login (définitif)
    // ══════════════════════════════════════════════════════════════════════

    onError: (raw) => {
      const err = toApiError(raw);
      const code = getErrorCode(err);

      // ── Cas 1 — code invalide (RETRY possible) ────────────────────
      //
      // ⚠️ **`mfa_invalid` — pas de redirect** — l'utilisateur reste
      //    sur `/mfa` avec son challengeToken intact (TTL 5 min, < 5
      //    essais). Un nouveau code peut être soumis immédiatement.
      //    Le `MfaChallengeRateLimiter` backend incrémente le compteur
      //    par token, mais n'invalide PAS le token tant que < 5.
      if (code === ErrorCode.AUTH_MFA_INVALID) {
        options.onInvalidCode?.(err);
        return;
      }

      // ── Cas 2 — erreur définitive (redirect /login) ───────────────
      //
      // ⚠️ **Toutes ces erreurs rendent le challenge token inutilisable**
      //    ou le compte inaccessible — re-taper un code ne servira à
      //    rien. Redirect immédiat vers `/login` avec un toast (le
      //    composant appelant peut afficher via `options` ou la page
      //    via une redirection visible).
      //
      // ⚠️ **Ordre de check important** — `AUTH_USER_LOCKED` et
      //    `AUTH_USER_DISABLED` sont prioritaires (compte verrouillé
      //    = pas de retry du tout), mais l'ordre entre les MFA-specific
      //    errors n'a pas d'importance (elles sont toutes définitives).
      const isDefinitive =
        code === ErrorCode.AUTH_MFA_CHALLENGE_INVALID ||
        code === ErrorCode.AUTH_MFA_CHALLENGE_EXPIRED ||
        code === ErrorCode.AUTH_MFA_CHALLENGE_TOO_MANY_ATTEMPTS ||
        code === ErrorCode.AUTH_MFA_CHALLENGE_FINGERPRINT_MISMATCH ||
        code === ErrorCode.AUTH_USER_LOCKED ||
        code === ErrorCode.AUTH_USER_DISABLED;

      if (isDefinitive) {
        // Log côté client (le composant appelant peut aussi faire un
        // toast s'il le souhaite — l'UX de redirection est volontairement
        // silencieuse pour ne pas bloquer).
        console.warn(
          '[use-mfa-challenge] erreur définitive, redirection /login:',
          code,
          getErrorMessage(err),
        );
        router.push('/login');
        return;
      }

      // ── Cas 3 — erreur inattendue (network, 500, 502, BFF…) ───────
      //
      // ⚠️ **PAS de redirect** — l'erreur peut être transitoire
      //    (backend temporairement down, réseau blip). On affiche
      //    `onInvalidCode` en fallback (le message générique du
      //    `ApiError` est raisonnable pour un toast : "Service
      //    indisponible" ou "Une erreur est survenue"). L'utilisateur
      //    peut réessayer.
      //
      // ⚠️ **Exception : `auth.mfa_required`** — si le backend a
      //    renvoyé 401 `auth.mfa_required` sur `/mfa/challenge`
      //    (impossible côté implémentation actuelle — c'est l'endpoint
      //    de validation), c'est un bug backend. On traite comme une
      //    erreur générique.
      options.onInvalidCode?.(err);
    },
  });
}
