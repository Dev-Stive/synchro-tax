/**
 * Rôle : Hook `useMutation` pour **login générique** ET **login
 * org-scoped** — orchestre l'appel BFF, le state client, le MFA
 * handoff, le `pending_verification` handoff, et l'agrégation des
 * permissions. Gère 4 branches de sortie distinctes.
 *
 * **4 branches** :
 *
 *   1. **Succès — pas de MFA, pas de pending (200)** :
 *        a. Cookie `guc_session` posé par le BFF (`Set-Cookie`
 *           dans la réponse HTTP — invisible au JS).
 *        b. `setQueryData(authKeys.me(), data.user)` — cache profil
 *           chaud (aucun refetch).
 *        c. **Fetch bloquant** de la session complète :
 *           `authApi.me()` + `authApi.myOrganizations()` puis
 *           `authApi.myPermissions(orgId)` par org UNIQUE →
 *           `setSession({ user, organizations, permissions,
 *           expiresAt })` avec les vraies orgs et l'union complète
 *           des permissions.
 *        d. Redirect : `/me/organizations` si `needsOnboarding ===
 *           true`, sinon `/`.
 *        e. `router.refresh()` — sync RSC finale (header serveur,
 *           Server Components qui appellent `getSession()`).
 *
 *   2. **MFA requise (401 `auth.mfa_required`)** :
 *        - le backend a émis un `challengeToken` (HMAC signé, TTL
 *          5 min) SANS poser de cookie (pas de session créée) ;
 *        - PAS de `setSession` (pas encore authentifié) ;
 *        - redirect vers `/mfa?token=<challengeToken>` ;
 *        - le hook `use-mfa-challenge` prend le relais pour
 *          l'étape 2 (validation TOTP/recovery).
 *
 *   3. **Pending verification (403 `auth.pending_verification`)** :
 *        - le compte existe, le mot de passe est correct, MAIS
 *          l'email/téléphone n'est pas encore vérifié (utilisateur
 *          n'a pas validé le code reçu à `register`) ;
 *        - PAS de `setSession` (compte pas encore activé) ;
 *        - le backend a soit réutilisé le challenge `signup` actif
 *          (code envoyé à register), soit créé + envoyé un nouveau
 *          code ;
 *        - redirect vers
 *          `/verify?email=...&phone=...&org=...&resend_at=...&from=login` ;
 *        - la page `verify-contact` pré-remplit le formulaire, le
 *          countdown « Renvoyer » est initialisé depuis
 *          `resend_at`, et le flag `from=login` adapte le message
 *          (« Activez votre compte avant de vous connecter »).
 *
 *   4. **Erreur backend (401 invalid_credentials, 403 locked/
 *      disabled, 400…)** :
 *        - `options.onError?.(err)` — le composant appelant
 *          affiche un toast ;
 *        - pas de redirect (l'utilisateur reste sur le formulaire
 *          avec son email préservé, son mot de passe effacé).
 *
 * ⚠️ **Fetch bloquant — tradeoff UX/latence** — On attend la session
 *    complète (`authApi.me()` + `authApi.myOrganizations()` +
 *    `authApi.myPermissions(orgId)` pour chaque org unique,
 *    ~50-200ms warm backend) AVANT de naviguer → la destination
 *    voit immédiatement les vraies orgs ET toutes les permissions,
 *    sans état client incomplet. Le `router.refresh()` reste
 *    obligatoire pour les Server Components (header RSC, layouts
 *    serveur) et rattrape la session complète si le chargement
 *    client secondaire échoue.
 *
 * ⚠️ **Agrégation `permissions` = UNION sur toutes les orgs** —
 *    identique à `_loadSession` côté serveur (`session.ts`). Dédup
 *    par `organizationId` (un user peut avoir 2 entrées staff +
 *    customer pour la même org → 1 seul appel permissions).
 *
 * ⚠️ **`Session.permissions` n'est PAS un gate org-scoped** —
 *    c'est l'UNION de toutes les orgs. Pour gater DANS une org
 *    (`/o/:orgId/…`), utiliser `getOrgPermissions(orgId)` côté
 *    serveur (cached, org-scoped). Côté client, la prop `session`
 *    du `AuthProvider` transporte l'union (utile pour les menus
 *    globaux et le routing post-login, PAS pour les boutons
 *    org-scoped).
 *
 * ⚠️ **Échec du fetch post-login — best-effort** — le cookie
 *    `guc_session` EST déjà posé côté navigateur. Si le fetch
 *    secondaire échoue (network blip, 500 transitoire), on ne
 *    publie PAS de session partielle et `router.refresh()` recharge
 *    la session complète côté serveur au prochain render. La
 *    destination voit alors la bonne session.
 *
 * ⚠️ **Pas de stockage du mot de passe en mémoire** — une fois le
 *    401 MFA ou 403 pending reçu, le mot de passe n'est PLUS
 *    nécessaire : le `challengeToken` (MFA) ou le contact vérifié
 *    (pending) prouvent que l'étape 1 a réussi. Le hook ne
 *    conserve RIEN du body de la mutation en dehors du passage à
 *    `authApi`.
 *
 * ⚠️ **`onError` reçoit `variables`** — TanStack Query v5 passe
 *    `(error, variables, context)` à `onError`. On utilise
 *    `variables.orgSlug` pour préserver le contexte org dans le
 *    redirect `/verify` (sans avoir à parser la réponse
 *    d'erreur côté serveur).
 *
 * ⚠️ **Lecture `problem.email` / `problem.phoneE164`** —
 *    `ProblemDetail` (type frontend) ne connaît PAS ces champs — ils
 *    sont propres au backend `auth.pending_verification`. On les lit
 *    via cast runtime avec `typeof === 'string'` (safe). Aucune
 *    dépendance sur un type de contrat qui pourrait dériver si le
 *    backend enrichit la réponse.
 *
 * ⚠️ **`setQueryData` vs `invalidateQueries`** — la réponse `login`
 *    contient DÉJÀ `data.user`. `setQueryData` populate sans
 *    réseau. Le fetch post-login écrit directement dans
 *    `authKeys.me()` et `meKeys.organizations()` → aucun composant
 *    `useQuery` ne re-fetchera. Les permissions sont agrégées dans
 *    `AuthSession` (pas de clé TanStack dédiée — `getOrgPermissions`
 *    côté serveur est la source de vérité par org).
 *
 * ⚠️ **`needsOnboarding` — narrow runtime** — champ présent
 *    UNIQUEMENT sur `LoginWithOrganizationResponse`. Sur
 *    `LoginResponse` (générique), il est `undefined`. Guard `in`
 *    narrow correctement les 2 types sans `?.` ni cast.
 *
 * ⚠️ **Pas de catch sur `NEXT_REDIRECT`** — hook client-side
 *    (`'use client'`), `useRouter().push()`, pas `redirect()`. Le
 *    pattern `router.push(url)` + `router.refresh()` est le pattern
 *    correct pour un client component (le `redirect()` server-only
 *    ne s'applique pas).
 *
 * ⚠️ **`orgSlug` optionnel — 3 impacts** :
 *      1. Le path BFF : `/api/auth/login` vs `/api/auth/login/{slug}`.
 *      2. Le shape du body de réponse : `LoginResponse` vs
 *         `LoginWithOrganizationResponse` (superset).
 *      3. Le redirect `/verify?org=<slug>` en cas de
 *         pending_verification (préserve le contexte org).
 *
 * Dépend de :
 *   - `@tanstack/react-query` (`useMutation`, `useQueryClient`)
 *   - `next/navigation` (`useRouter`)
 *   - `@workspace/contracts` (`LoginRequest`, `LoginResponse`,
 *     `LoginWithOrganizationResponse`)
 *   - `@/features/auth/api/api` (`authApi.login`, `authApi.loginByOrg`,
 *     `authApi.me`, `authApi.myOrganizations`, `authApi.myPermissions`)
 *   - `@/lib/api/errors` (`ErrorCode`, `getErrorCode`,
 *     `getErrorMessage`, `isApiError`, `toApiError`)
 *   - `@/lib/constants/permissions` (`isPermission`, `PermissionCode`)
 *   - `@/lib/state/query-keys` (`authKeys.me`, `meKeys.organizations`)
 *   - `@/providers/auth-provider` (`useAuth().setSession`)
 *
 * Utilisé par :
 *   - `app/[locale]/(auth)/login/page.tsx` (login générique)
 *   - `app/[locale]/(auth)/login/[slug]/page.tsx` (login org-scoped)
 *   - `features/auth/flows/login-flow.tsx` (orchestrateur UI)
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, user_sessions, verification_challenges)
 *   - `0024_organization_marketplace` (needsOnboarding,
 *     `/v1/me/organizations`, `/v1/me/permissions`)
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
import { isPermission, type PermissionCode } from '@/lib/constants/permissions';
import { authKeys, meKeys } from '@/lib/state/query-keys';
import { useAuth } from '@/providers/auth-provider';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variables de la mutation — body login (`LoginRequest`) + `orgSlug`
 * optionnel.
 *
 * ⚠️ **`orgSlug` influe sur 3 choses** (voir JSDoc d'en-tête) :
 *      1. Le path BFF (`/api/auth/login` vs `/api/auth/login/{slug}`).
 *      2. Le shape du body de réponse (`LoginResponse` vs
 *         `LoginWithOrganizationResponse` — superset).
 *      3. Le redirect `/verify?org=<slug>` en cas de
 *         `pending_verification`.
 *
 * ⚠️ **`orgSlug` n'est PAS une credential** — c'est juste un
 *    contexte de routage. Le backend vérifie l'appartenance à l'org
 *    (ou retourne `needsOnboarding: true` si l'utilisateur n'y a
 *    pas accès).
 */
export interface LoginVariables extends LoginRequest {
  /**
   * Slug d'organisation — active le login **org-scoped**.
   *
   * ⚠️ **Fourni** → POST `/api/auth/login/{slug}`, retourne
   *    `LoginWithOrganizationResponse` (superset avec
   *    `organization`, `isStaff`, `isCustomer`, `needsOnboarding`).
   *
   * ⚠️ **Absent** → POST `/api/auth/login`, retourne `LoginResponse`
   *    (générique).
   *
   * ⚠️ **Slug invalide** → 404 `marketplace.organization_not_found`
   *    (remonté via `options.onError`, pas de redirect pending).
   *
   * ⚠️ **Préservé en cas de pending** — voir
   *    `onError`/`AUTH_PENDING_VERIFICATION` : le slug est
   *    réinjecté dans le redirect `/verify?org=<slug>` pour
   *    que la page `verify-contact` sache rediriger vers
   *    `/login/<slug>` après activation (contexte org maintenu
   *    jusqu'au login).
   */
  orgSlug?: string;
}

/**
 * Callbacks optionnels passés par le composant appelant.
 *
 * ⚠️ **Tous optionnels** — le hook fonctionne sans callbacks (les
 *    redirects internes MFA/pending/succès couvrent le flow standard).
 *    Les callbacks servent pour des side-effects custom (analytics,
 *    toast contextuel, fermeture d'un Sheet parent).
 */
export interface UseLoginOptions {
  /**
   * Appelé sur succès, **AVANT** la redirection (`router.push` +
   * `router.refresh`).
   *
   * ⚠️ **Narrow au call site** — `data` est l'union
   *    `LoginResponse | LoginWithOrganizationResponse`. Le caller
   *    fait `'needsOnboarding' in data` pour narrow vers le type
   *    org-scoped (qui contient `organization`, `isStaff`,
   *    `isCustomer`, `needsOnboarding`).
   *
   * @example Afficher le nom de l'org dans un toast
   *   ```tsx
   *   onSuccess: (data) => {
   *     if ('needsOnboarding' in data && data.needsOnboarding) {
   *       toast.info(`Bienvenue ! Rejoignez ${data.organization.displayName}`);
   *     }
   *   }
   *   ```
   */
  onSuccess?: (data: LoginResponse | LoginWithOrganizationResponse) => void;

  /**
   * Appelé sur erreur, **AVANT** que le hook ne gère MFA / pending /
   * toast fallback.
   *
   * ⚠️ **Reçoit `ApiError`** — la forme normalisée produite par
   *    `toApiError`. Le caller peut faire `getErrorCode(err)` pour
   *    brancher sur `ErrorCode.AUTH_MFA_REQUIRED` /
   *    `ErrorCode.AUTH_PENDING_VERIFICATION` / autre.
   *
   * ⚠️ **Appelé pour MFA et pending AUSSI** — même si le hook
   *    redirige automatiquement dans ces deux cas, `onError` est
   *    invoqué en premier. Le caller peut donc logger l'événement
   *    (analytics) sans avoir à dupliquer la logique de redirect.
   *
   * ⚠️ **Ordre** — `onError` → puis redirect MFA/pending OU pas de
   *    redirect (autres erreurs). Le caller ne peut PAS annuler le
   *    redirect (il est déclenché après le retour de `onError`).
   */
  onError?: (error: unknown) => void;
}

/**
 * Union du body de succès.
 *
 * ⚠️ **Narrow runtime par `'needsOnboarding' in data`** — champ
 *    présent UNIQUEMENT sur `LoginWithOrganizationResponse`.
 */
type LoginSuccessResponse = LoginResponse | LoginWithOrganizationResponse;

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Récupère et agrège les permissions de plusieurs organisations en
 * parallèle.
 *
 * **Algorithme** :
 *   1. `Promise.all` sur `authApi.myPermissions(orgId)` pour chaque
 *      org (les appels sont parallèles, latence = max des N latences
 *      ≈ 50-200ms, pas N × latence).
 *   2. Filtrage de chaque `res.permissions` via `isPermission()`
 *      (rejette les codes inconnus — backend en avance sur
 *      frontend).
 *   3. Union dans un `Set<PermissionCode>` (dédupliqué).
 *
 * ⚠️ **Fail-fast strict** — si UN SEUL appel `myPermissions(orgId)`
 *    échoue (network, 401, 500), le `Promise.all` rejette et la
 *    fonction throw. C'est INTENTIONNEL : publier un ensemble
 *    INCOMPLET de permissions donnerait à l'utilisateur un état
 *    client qui masque des boutons auxquels il a droit (faux
 *    négatifs silencieux). Mieux vaut ne pas publier de session
 *    du tout et laisser `router.refresh()` recharger proprement
 *    côté serveur.
 *
 * ⚠️ **Union ≠ gate org-scoped** — le `Set` retourné est l'union
 *    plateforme + toutes les orgs. NE PAS l'utiliser pour gater un
 *    bouton DANS une org spécifique — utiliser
 *    `getOrgPermissions(orgId)` côté serveur.
 *
 * @internal
 *
 * @param organizationIds - UUIDs des organisations UNIQUES (déjà
 *        dédupliqués par le caller via `new Set(...)`). Si un
 *        doublon persiste, `myPermissions` sera appelé 2× pour la
 *        même org (overhead réseau, mais résultat identique).
 *
 * @returns `Set<PermissionCode>` — union filtrée par `isPermission`.
 *          Peut être vide si l'utilisateur n'a aucune org ou aucune
 *          permission.
 *
 * @throws `ApiError` — si un appel `myPermissions` échoue (401,
 *         500, network). Le caller (`onSuccess` du hook) catch et
 *         continue best-effort (cookie déjà posé, `router.refresh()`
 *         rattrape).
 */
async function fetchAggregatedPermissions(
  organizationIds: readonly string[],
): Promise<Set<PermissionCode>> {
  // `Promise.all` — 1 appel par org unique, en parallèle.
  const responses = await Promise.all(organizationIds.map((orgId) => authApi.myPermissions(orgId)));

  // Union filtrée — `isPermission` rejette les codes inconnus.
  const out = new Set<PermissionCode>();
  for (const res of responses) {
    for (const raw of res.permissions) {
      if (isPermission(raw)) out.add(raw);
    }
  }
  return out;
}

/**
 * Extrait les champs `pending_verification` d'un `problem` inconnu.
 *
 * ⚠️ **Safe par construction** — pas de dépendance sur un type de
 *    contrat qui pourrait dériver. Chaque champ est vérifié via
 *    `typeof === 'string'` avant usage. Un champ manquant ou mal
 *    typé est simplement `null` (pas de crash).
 *
 * ⚠️ **Retourne `null` si AUCUN canal** — si le problem details ne
 *    contient ni `email` ni `phoneE164` (incohérence backend, bug à
 *    investiguer), on retourne `null` et le hook fallback sur
 *    `options.onError` (le message brut backend est affiché au lieu
 *    d'un redirect cassé vers `/verify` sans params).
 *
 * ⚠️ **`resendAvailableAt` — ISO 8601 ou `null`** — le format attendu
 *    par `<VerifyContactForm>` est ISO 8601 (UTC). Si le backend
 *    retourne un format différent (bug), on l'ignore (null) et le
 *    formulaire initialise son countdown depuis `Date.now()` (plus
 *    permissif).
 *
 * @internal
 *
 * @param problem - Le `problem` brut de l'`ApiError` (peut être
 *        `unknown`, `null`, `undefined`, ou n'importe quel objet).
 *
 * @returns `{ email, phoneE164, resendAvailableAt }` ou `null` si
 *          pas de canal utilisable.
 */
function readPendingFields(problem: unknown): {
  /**
   * Email du compte pending — `null` si l'utilisateur s'est inscrit
   * uniquement par téléphone (ou si le backend ne l'a pas transmis).
   */
  email: string | null;
  /**
   * Téléphone E.164 du compte pending — `null` si l'utilisateur s'est
   * inscrit uniquement par email.
   */
  phoneE164: string | null;
  /**
   * Timestamp ISO 8601 à partir duquel un nouveau code peut être
   * demandé. `null` si le backend n'a pas fourni la valeur (le
   * formulaire initialisera son countdown depuis maintenant).
   */
  resendAvailableAt: string | null;
} | null {
  if (!problem || typeof problem !== 'object') return null;

  const p = problem as {
    email?: unknown;
    phoneE164?: unknown;
    resendAvailableAt?: unknown;
  };

  const email = typeof p.email === 'string' ? p.email : null;
  const phoneE164 = typeof p.phoneE164 === 'string' ? p.phoneE164 : null;
  const resendAvailableAt = typeof p.resendAvailableAt === 'string' ? p.resendAvailableAt : null;

  // Aucun canal → incohérence backend, fallback sur onError.
  if (!email && !phoneE164) return null;

  return { email, phoneE164, resendAvailableAt };
}

// ════════════════════════════════════════════════════════════════════════════
// HOOK
// ════════════════════════════════════════════════════════════════════════════

/**
 * Hook de login — orchestre le flow BFF + le state client + le MFA
 * handoff + le pending_verification handoff + l'agrégation des
 * permissions.
 *
 * ⚠️ **`useMutation<LoginSuccessResponse, Error, LoginVariables>`** —
 *    la mutation expose `mutate`, `mutateAsync`, `isPending`, `error`,
 *    `data`, `reset`. Le caller (form) utilise typiquement `mutate`
 *    sur `onSubmit` et `isPending` sur le bouton submit.
 *
 * ⚠️ **Aucun état interne** — pas de `useState`, pas de
 *    `useEffect`. Le hook ne fait QUE brancher la mutation sur le
 *    state global (`AuthProvider.setSession`) et le routeur. Les
 *    états locaux (form values, erreur inline) vivent dans le flow
 *    appelant (`login-flow.tsx`).
 *
 * @param options - `{ onSuccess?, onError? }`. Optionnel, défaut
 *        `{}`. Les callbacks sont invoqués AVANT les redirects
 *        internes (MFA / pending / succès).
 *
 * @returns L'instance `useMutation` de TanStack Query.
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
 *   // → 200 → redirect / ou /me/organizations
 *   // → 401 mfa_required → redirect /mfa?token=...
 *   // → 403 pending_verification → redirect /verify?email=...&org=acme-cm&from=login
 *   ```
 *
 * @example Feedback contextuel sur succès org-scoped
 *   ```tsx
 *   const login = useLogin({
 *     onSuccess: (data) => {
 *       if ('needsOnboarding' in data && data.needsOnboarding) {
 *         toast.info(`Bienvenue ! Rejoignez ${data.organization.displayName}`);
 *       }
 *     },
 *   });
 *   ```
 *
 * @example Logger toutes les erreurs (analytics)
 *   ```tsx
 *   const login = useLogin({
 *     onError: (err) => {
 *       const apiErr = toApiError(err);
 *       analytics.track('login_error', {
 *         code: getErrorCode(apiErr),
 *         status: apiErr.status,
 *       });
 *     },
 *   });
 *   ```
 */
export function useLogin(options: UseLoginOptions = {}) {
  // ── Routeur Next.js (client-side) ──────────────────────────────────
  //
  // ⚠️ `useRouter` de `next/navigation` (PAS `next/router`) — App
  //    Router. Le `push()` change l'URL et déclenche le render du RSC
  //    destination. Le `refresh()` force en plus le re-render du
  //    layout serveur (voir étape 5 de `onSuccess`).
  const router = useRouter();

  // ── QueryClient TanStack (accès au cache) ──────────────────────────
  //
  // ⚠️ `setQueryData` populate le cache SANS réseau. Utilisé pour
  //    écrire `data.user` (profil) et `me` (profil confirmé) après
  //    login — les futurs `useQuery({ queryKey: authKeys.me() })`
  //    recevront la donnée immédiatement (cache chaud).
  const queryClient = useQueryClient();

  // ── Session globale (AuthProvider) ─────────────────────────────────
  //
  // ⚠️ `setSession` met à jour l'état global React (`useAuth().session`
  //    devient non-null). Déclenche un re-render des composants qui
  //    consomment `useAuth()` (sidebar, user-menu, etc.). Appelé
  //    UNIQUEMENT sur succès (pas MFA, pas pending).
  const { setSession } = useAuth();

  return useMutation<LoginSuccessResponse, Error, LoginVariables>({
    // ══════════════════════════════════════════════════════════════════════
    // MUTATION FN — appel BFF via la façade API
    // ══════════════════════════════════════════════════════════════════════

    /**
     * Appelle le BFF avec le body approprié selon `orgSlug`.
     *
     * ⚠️ **`authApi` au lieu de `http.post` direct** — centralise les
     *    chemins. Un renommage de route ne touche QUE `routes.ts` +
     *    `api.ts`.
     *
     * ⚠️ **Shapes différents** :
     *      - `authApi.login(body)` → `LoginResponse` ;
     *      - `authApi.loginByOrg(orgSlug, body)` → `LoginWithOrganizationResponse`.
     *    Le hook expose l'union `LoginSuccessResponse` ; le caller
     *    narrow au call site.
     *
     * ⚠️ **Spread `{ orgSlug, ...body }`** — `orgSlug` est extrait
     *    AVANT le spread pour ne PAS être envoyé au backend (le slug
     *    est porté par l'URL, pas le body). Le body contient
     *    strictement `{ email?, phoneE164?, password }`.
     *
     * ⚠️ **Erreurs propagées telles quelles** — `authApi` throw des
     *    `ApiError` (problème RFC 9457). TanStack les stocke dans
     *    `mutation.error` et les passe à `onError`. Pas de try/catch
     *    ici (le catch se fait dans `onError`).
     */
    mutationFn: async ({ orgSlug, ...body }) => {
      return orgSlug ? authApi.loginByOrg(orgSlug, body) : authApi.login(body);
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON SUCCESS — fetch full session + navigate
    // ══════════════════════════════════════════════════════════════════════

    /**
     * Succès — fetch la session complète (orgs + permissions) puis
     * navigue.
     *
     * ⚠️ **`async`** — la fonction attend `authApi.me()` +
     *    `authApi.myOrganizations()` + `authApi.myPermissions()` avant
     *    de naviguer. TanStack Query supporte `onSuccess: async` —
     *    l'attente ne bloque PAS le thread, mais `mutation.isPending`
     *    reste `true` jusqu'à résolution (bouton submit reste
     *    disabled).
     *
     * ⚠️ **`await router.push` n'est PAS nécessaire** — `router.push`
     *    est synchrone (retourne `void`), il schedule la navigation
     *    sans bloquer. Le `router.refresh()` qui suit schedule aussi
     *    un re-render RSC. L'ordre `push` puis `refresh` est correct.
     */
    onSuccess: async (data) => {
      // ── Callback caller (analytics, toast contextuel) ─────────────
      options.onSuccess?.(data);

      // ── 1. CACHE profil — `setQueryData` (pas de refetch) ─────────
      //
      // ⚠️ **`setQueryData`** — on a DÉJÀ `data.user` complet (réponse
      //    login). Écriture directe dans le cache (aucun round-trip
      //    réseau). Les `useQuery({ queryKey: authKeys.me() })` futurs
      //    recevront la donnée immédiatement.
      queryClient.setQueryData(authKeys.me(), data.user);

      // ── 2. FETCH BLOQUANT — session complète (user + orgs + perms) ─
      //
      // ⚠️ **`Promise.all` en parallèle** — gain de latence
      //    (~50-150ms warm backend vs 100-300ms séquentiel pour
      //    `me` + `orgs`).
      //
      // ⚠️ **Try/catch best-effort** — si le fetch échoue (network
      //    blip, 500 transitoire, race avec propagation RLS), on
      //    N'AFFICHE PAS d'erreur et on ne publie PAS de session
      //    partielle. `router.refresh()` (étape 5) recharge la
      //    session complète côté serveur. Le cookie est déjà posé,
      //    l'utilisateur EST authentifié.
      try {
        const [me, orgs] = await Promise.all([authApi.me(), authApi.myOrganizations()]);

        // ⚠️ **`Array.isArray` guard** — défense contre un backend
        //    qui retournerait `{ items: null }` ou un objet malformé
        //    (ne devrait jamais arriver si `MyOrganizationsControllerListResponse`
        //    est respecté, mais coût négligeable).
        const organizations = Array.isArray(orgs.items) ? orgs.items : [];

        // ── 3a. Permissions — union sur les orgs UNIQUES ───────────
        //
        // ⚠️ **Dédup par `organizationId`** — staff + customer sur la
        //    même org = 1 seul appel permissions (l'union est
        //    identique). Gain réseau non-négligeable sur les comptes
        //    multi-kind.
        const uniqueOrgIds = Array.from(new Set(organizations.map((o) => o.id)));
        const permissions = await fetchAggregatedPermissions(uniqueOrgIds);

        // ── 3b. Session complète (orgs + expiration) ───────────────
        //
        // ⚠️ **`setSession` avec `organizations` peuplées** — la
        //    destination (`/` ou `/me/organizations`) verra
        //    `useAuth().organizations` correct dès le premier render.
        //    Aucune frame avec `organizations[0] === undefined`. La
        //    réponse login reste la source de l'expiration de session
        //    (`data.session.expiresAt` — déjà fournie par le BFF).
        setSession({
          user: me,
          organizations,
          permissions,
          expiresAt: data.session.expiresAt,
        });

        // ── 3c. Cache fraîche (profile + orgs) ─────────────────────
        //
        // ⚠️ **`setQueryData` sur `meKeys.organizations()`** — les
        //    futurs `useQuery({ queryKey: meKeys.organizations() })`
        //    recevront `orgs` sans réseau (cache chaud).
        //
        // ⚠️ **Re-écriture de `authKeys.me()` avec `me`** — `me` est
        //    le profil FETCHÉ (source de vérité serveur) qui peut
        //    différer légèrement de `data.user` (le login response
        //    peut avoir un léger décalage si un rehash a eu lieu).
        //    Utiliser `me` garantit la cohérence avec les autres
        //    endpoints.
        queryClient.setQueryData(authKeys.me(), me);
        queryClient.setQueryData(meKeys.organizations(), orgs);
      } catch (err) {
        // Best-effort — le cookie est posé et `router.refresh()` re-fetch
        // la session complète côté RSC (voir étape 5).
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

      router.push(needsOnboarding ? '/me/organizations' : '/');

      // ── 5. SYNC SSR — `router.refresh()` (RSC re-render) ──────────
      //
      // ⚠️ **Pourquoi `refresh()` après `push()`** — `push()` change
      //    l'URL et déclenche le render du RSC destination.
      //    `refresh()` force en plus le re-render du layout serveur
      //    qui contient `<AppProviders initialSession={...}>` →
      //    `getSession()` re-fetch côté serveur → `initialSession`
      //    prop change → `AuthProvider.useEffect` propage la session
      //    complète. Indispensable si le fetch client secondaire a
      //    échoué (voir catch ci-dessus).
      //
      // ⚠️ **Ordre** — `push` puis `refresh` (pas l'inverse). `refresh`
      //    sur l'URL destination est le comportement voulu.
      router.refresh();
    },

    // ══════════════════════════════════════════════════════════════════════
    // ON ERROR — MFA handoff, pending handoff, ou toast
    // ══════════════════════════════════════════════════════════════════════

    /**
     * Erreur — branchement sur le code applicatif.
     *
     * ⚠️ **TanStack Query v5** — signature `(error, variables,
     *    context)`. On utilise `variables.orgSlug` pour préserver le
     *    contexte org dans le redirect `/verify`.
     */
    onError: (raw, variables) => {
      // ⚠️ **`toApiError` normalise tout** — `ApiError`, `Error`
      //    natif, string, unknown. Garantit une forme
      //    `{ status, problem }` stable pour le branchement.
      const err = toApiError(raw);
      const code = getErrorCode(err);

      // ── Cas 1 — MFA requise (401 `auth.mfa_required`) ─────────────
      //
      // ⚠️ **PAS de `setSession`** — aucune session créée. Le
      //    `challengeToken` (HMAC signé) prouve que l'étape 1 a
      //    réussi (password OK), mais l'utilisateur n'est PAS
      //    authentifié tant que le 2ᵉ facteur n'est pas validé.
      if (code === ErrorCode.AUTH_MFA_REQUIRED) {
        const token = isApiError(err) ? err.problem.challengeToken : undefined;

        // Fail-safe : si le backend a oublié le token (bug), on
        // affiche une erreur générique au lieu de rediriger vers
        // une page MFA inutilisable (sans token = pas de challenge).
        if (!token) {
          options.onError?.(err);
          console.error('[use-login] 401 auth.mfa_required sans challengeToken', err);
          return;
        }

        // ⚠️ **Redirect `/mfa?token=...`** — token en query string
        //    (visible URL mais signé HMAC → non-forgeable, TTL
        //    5 min). Le hook `use-mfa-challenge` consomme ce token
        //    à l'étape 2.
        //
        // ⚠️ **Ordre** — `options.onError` AVANT le push, pour que
        //    le caller puisse logger/tracker avant navigation.
        options.onError?.(err);
        router.push(`/mfa?token=${encodeURIComponent(token)}`);
        return;
      }

      // ── Cas 1bis — Pending verification (403) ─────────────────────
      //
      // ⚠️ **Redirection vers `/verify`** — la page
      //    affichera le formulaire avec les canaux pré-remplis
      //    (`email` / `phone`), le countdown « Renvoyer dans Xs »
      //    (depuis `resend_at`), et le flag `from=login` pour
      //    adapter le message (« Activez votre compte avant de vous
      //    connecter » au lieu de « Vérifiez votre compte »).
      if (code === ErrorCode.AUTH_PENDING_VERIFICATION) {
        // ⚠️ **`readPendingFields` retourne `null`** si le problem
        //    details manque `email` ET `phoneE164` — backend
        //    incohérent (bug à investiguer). Fallback sur le
        //    message d'erreur brut plutôt qu'un redirect cassé vers
        //    `/verify` sans params (formulaire vide).
        const fields = isApiError(err) ? readPendingFields(err.problem) : null;

        if (!fields) {
          options.onError?.(err);
          console.warn('[use-login] 403 auth.pending_verification sans canaux', err);
          return;
        }

        // ⚠️ **URLSearchParams** — encode automatiquement `@`, `.`,
        //    `+` (téléphone), etc. Un email `a+b@example.cm` casse
        //    une concaténation naïve.
        const params = new URLSearchParams();
        if (fields.email) params.set('email', fields.email);
        if (fields.phoneE164) params.set('phone', fields.phoneE164);
        if (variables.orgSlug) params.set('org', variables.orgSlug);
        if (fields.resendAvailableAt) {
          params.set('resend_at', fields.resendAvailableAt);
        }
        params.set('from', 'login');

        options.onError?.(err);
        router.push(`/verify?${params.toString()}`);
        return;
      }

      // ── Cas 2 — autre erreur (401 invalid_credentials, 403 locked, 400…) ──
      //
      // ⚠️ **Pas de redirect** — l'utilisateur reste sur le
      //    formulaire avec son email préservé (mais pas son mot de
      //    passe, pour la sécurité). Le composant appelant affiche
      //    un toast via `options.onError`.
      //
      // ⚠️ **Cas notables** (relayés au composant via l'ApiError) :
      //    - 401 `auth.invalid_credentials` → « Identifiants invalides » ;
      //    - 403 `auth.user_locked` → « Compte verrouillé, réessayez dans X min » ;
      //    - 403 `auth.user_disabled` → « Compte désactivé, contactez le support » ;
      //    - 404 `marketplace.organization_not_found` (org-scoped) →
      //      « Cette organisation n'existe pas ou n'est plus publiée » ;
      //    - 400 `bff.invalid_json` (BFF) → erreur BFF interne ;
      //    - 500/502/503/504 → « Service indisponible ».
      options.onError?.(err);
      console.warn('[use-login] erreur:', getErrorMessage(err));
    },
  });
}
