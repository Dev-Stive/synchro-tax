/**
 * Rôle : **Façade API auth** — point d'entrée unique pour tous les
 * appels HTTP de la feature `auth/`. Chaque fonction encapsule :
 *
 *   1. **Le bon chemin** (BFF ou direct backend) selon que le cookie
 *      httpOnly `guc_session` doit être posé/effacé ou non.
 *   2. **La bonne méthode HTTP** (`http.post`, `http.get`, `http.delete`).
 *   3. **Le bon type de retour** (schémas `@workspace/contracts`).
 *
 * ⚠️ **Stratégie de routage** (minimisation du BFF) :
 *
 *    **BFF** — endpoints qui posent/effacent le cookie httpOnly :
 *      - `login` / `loginByOrg` (pose `guc_session`) ;
 *      - `mfaChallenge` (pose `guc_session` après 2ᵉ facteur) ;
 *      - `logout` (efface `guc_session`) ;
 *      - `refresh` (rotation silencieuse du token).
 *
 *    **Direct backend** (`API.url` + `/v1/...`) — endpoints sans
 *    cookie à manipuler :
 *      - `me` / `myOrganizations` (session déjà posée par login,
 *        lecture pure — hydratation post-login côté client) ;
 *      - `mySessions` (liste les sessions actives de l'utilisateur) ;
 *      - `register` / `registerByOrg` (aucun cookie — compte
 *        `pending_verification`) ;
 *      - `verifyContact` (valide OTP, pas de session) ;
 *      - `passwordResetRequest` / `passwordResetConfirm` (pas de
 *        session, backend révoque les sessions serveur) ;
 *      - `oauthLink` / `oauthUnlink` / `listOAuthIdentities` (session
 *        déjà établie) ;
 *      - `oauthAuthorizeUrl` (retourne une URL — browser redirect).
 *
 * ⚠️ **Pas de logique métier** — ce fichier ne fait QUE wrapper les
 *    appels HTTP. Les décisions (redirect MFA, invalidation cache,
 *    toast d'erreur) vivent dans les hooks (`use-login.ts`, etc.).
 *
 * ⚠️ **Idempotency-Key automatique** — `http.post` génère un
 *    `Idempotency-Key` UUID v4 sur chaque POST (côté `client.ts`).
 *    Aucune action nécessaire ici.
 *
 * ⚠️ **Credential cookies automatique** — `http` pose
 *    `credentials: 'include'` sur chaque requête. Le cookie httpOnly
 *    `guc_session` est envoyé automatiquement (same-origin pour BFF,
 *    cross-origin avec CORS pour direct backend).
 *
 * ⚠️ **`me()` / `myOrganizations()` — session hydration post-login** —
 *    le backend `login` ne retourne QUE `{ user, session }` (pas
 *    d'organisations). Pour éviter le flash `organizations: []` (voir
 *    `use-login.ts`), les hooks appellent ces 2 endpoints en parallèle
 *    juste après le login, avant `router.refresh()`. Pattern identique
 *    à `getSession()` (`@/lib/auth/session`) côté serveur, mais version
 *    client (`http` cross-origin). L'expiration vient directement de
 *    `session.expiresAt` dans la réponse login.
 *
 * Dépend de :
 *   - `@/lib/api/client` (`http`)
 *   - `@/lib/constants/config` (`API.url`)
 *   - `@/lib/constants/routes` (`BFF.auth.*`)
 *   - `@workspace/contracts` (types bodies + responses)
 *
 * Utilisé par (organisation par sous-dossier — voir `hooks/index.ts`) :
 *
 *   **Auth flow** (`hooks/auth/` — 7 hooks) :
 *   - `features/auth/hooks/auth/use-login.ts`      (login + hydration session)
 *   - `features/auth/hooks/auth/use-register.ts`   (register + redirect verify-contact)
 *   - `features/auth/hooks/auth/use-mfa-challenge.ts` (MFA + fetch session)
 *   - `features/auth/hooks/auth/use-verify-contact.ts` (verify OTP + redirect login)
 *   - `features/auth/hooks/auth/use-password-reset.ts` (request + confirm)
 *   - `features/auth/hooks/auth/use-logout.ts`     (logout + wipe cache)
 *   - `features/auth/hooks/auth/use-refresh.ts`    (refresh orchestré multi-onglets)
 *
 *   **OAuth** (`hooks/oauth/` — 4 hooks) :
 *   - `features/auth/hooks/oauth/use-oauth.ts`       (authorize URL + list identities)
 *   - `features/auth/hooks/oauth/use-oauth-link.ts`  (link provider)
 *   - `features/auth/hooks/oauth/use-oauth-unlink.ts` (unlink provider)
 *   - `features/auth/hooks/oauth/use-apple-sign-in.ts` (Apple ID natif)
 *
 *   **Me** (`hooks/me/` — 5 hooks) :
 *   - `features/auth/hooks/me/use-profile.ts`      (profil détaillé)
 *   - `features/auth/hooks/me/use-sessions.ts`     (liste sessions + révoquer)
 *   - `features/auth/hooks/me/use-devices.ts`      (CRUD devices)
 *   - `features/auth/hooks/me/use-mfa-factors.ts`  (enroll/confirm/revoke)
 *   - `features/auth/hooks/me/use-consents.ts`     (liste + update consents)
 *
 *   **Platform** (`hooks/platform/` — 1 hook) :
 *   - `features/auth/hooks/platform/use-users.ts`  (admin users CRUD)
 *
 *   **Components** :
 *   - `features/auth/components/oauth-button.tsx`  (bouton OAuth — utilise `oauthAuthorizeUrl`)
 *
 * Migration d'origine : aucune (façade HTTP pure).
 */

import type {
  ListOAuthIdentitiesResponseDto,
  LoginRequest,
  LoginResponse,
  LoginWithOrganizationResponse,
  LogoutRequest,
  LogoutResponse,
  MeControllerProfileResponse,
  MfaChallengeRequest,
  MfaChallengeResponse,
  MyOrganizationsControllerListResponse,
  OAuthIdentityResponseProvider,
  OAuthLinkRequest,
  OAuthLinkResponse,
  OAuthUnlinkRequest,
  OAuthUnlinkResponse,
  PasswordResetConfirmRequest,
  PasswordResetConfirmResponse,
  PasswordResetRequest,
  PasswordResetRequestResponse,
  RefreshSessionResponse,
  RegisterForOrgResponse,
  RegisterRequest,
  RegisterResponse,
  SessionResponseDto,
  VerifyContactRequest,
  VerifyContactResponse,
} from '@workspace/contracts';

import { http } from '@/lib/api/client';
import { API } from '@/lib/constants/config';
import { BFF } from '@/lib/constants/routes';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Options de `oauthAuthorizeUrl()`.
 */
export interface OAuthAuthorizeOptions {
  /** Slug d'organisation (login org-scoped via `<slug>.guc.cm`). */
  org?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CHEMINS BACKEND (appelés DIRECTEMENT — pas via BFF)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Chemins des endpoints backend appelés **directement** depuis le client
 * (pas via BFF). Le `http` client préfixe automatiquement avec
 * `API.url`.
 *
 * ⚠️ **Périmètre** — uniquement les endpoints qui :
 *      - ne posent PAS de cookie httpOnly `guc_session` ;
 *      - ne nécessitent PAS d'être rejoués sur le domaine frontend.
 *
 * ⚠️ **Ne JAMAIS ajouter** un endpoint qui pose/efface `guc_session`
 *    ici — utiliser `BFF.auth.*` (voir `@/lib/constants/routes.ts`).
 *
 * ⚠️ **`me` / `myOrganizations` / `mySessions` — exceptions notables**
 *    — ces endpoints sont protégés par le cookie `guc_session`
 *    (SessionGuard backend)
 *    MAIS ne posent/effacent PAS le cookie. Ils sont donc appelables en
 *    direct depuis le client (le navigateur envoie le cookie via
 *    `credentials: 'include'`). Le BFF n'est PAS nécessaire : le backend
 *    renvoie du JSON pur, pas de `Set-Cookie`.
 */
const AUTH_BACKEND = {
  /** `GET /v1/me` — profil de l'utilisateur courant (session requise). */
  me: '/v1/me',

  /** `GET /v1/me/organizations` — organisations accessibles (session requise). */
  myOrganizations: '/v1/me/organizations',

  /** `GET /v1/me/sessions` — sessions de l'utilisateur courant. */
  mySessions: '/v1/me/sessions',

  /** `POST /v1/auth/register` — crée un compte `pending_verification`. */
  register: '/v1/auth/register',

  /** `POST /v1/auth/register/:slug` — inscription org-scoped. */
  registerByOrg: (slug: string) => `/v1/auth/register/${encodeURIComponent(slug)}`,

  /** `POST /v1/auth/verify-contact` — valide un code OTP. */
  verifyContact: '/v1/auth/verify-contact',

  /** `POST /v1/auth/password-reset/request` — demande reset (anti-énum). */
  passwordResetRequest: '/v1/auth/password-reset/request',

  /** `POST /v1/auth/password-reset/confirm` — applique nouveau mdp. */
  passwordResetConfirm: '/v1/auth/password-reset/confirm',

  /** `GET /v1/auth/oauth/:provider` — initiation (302 vers provider). */
  oauthAuthorize: (provider: OAuthIdentityResponseProvider) => `/v1/auth/oauth/${provider}`,

  /** `POST /v1/auth/oauth/:provider/link` — lie un compte existant. */
  oauthLink: (provider: OAuthIdentityResponseProvider) => `/v1/auth/oauth/${provider}/link`,

  /** `DELETE /v1/auth/oauth/:provider/unlink` — délie un provider. */
  oauthUnlink: (provider: OAuthIdentityResponseProvider) => `/v1/auth/oauth/${provider}/unlink`,

  /** `GET /v1/me/oauth/identities` — liste les liens actifs. */
  oauthIdentities: '/v1/me/oauth/identities',
} as const;

// ════════════════════════════════════════════════════════════════════════════
// FAÇADE API
// ════════════════════════════════════════════════════════════════════════════

/**
 * Façade API auth — toutes les fonctions d'accès HTTP pour la feature
 * `auth/`.
 *
 * ⚠️ **Import unique** — les hooks doivent importer `authApi` (pas
 *    `http` + chemins en dur) :
 *    ```ts
 *    import { authApi } from '@/features/auth/api/api';
 *    await authApi.login({ email, password });
 *    ```
 *
 * ⚠️ **Pas de try/catch ici** — les erreurs `ApiError` remontent
 *    naturellement aux hooks (React Query `onError`). Voir
 *    `@/lib/api/errors` (`getErrorMessage`, `getErrorCode`, etc.).
 */
export const authApi = {
  // ══════════════════════════════════════════════════════════════════════════
  // LOGIN (BFF — pose cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/login` (BFF) — login générique.
   *
   * **Succès (200)** : cookie `guc_session` posé + `{ user, session }`.
   *
   * **MFA requise (401)** : `ApiError` avec `code: 'auth.mfa_required'`
   * et `challengeToken` dans `err.problem`. Le hook `use-login` doit
   * détecter ce cas et rediriger vers `/mfa?token=<challengeToken>`.
   *
   * ⚠️ **Pas d'organisations dans la réponse** — `LoginResponse` ne
   *    contient QUE `{ user, session }`. Pour récupérer les orgs,
   *    appeler `authApi.me()` + `authApi.myOrganizations()` après
   *    (voir `use-login.ts` → hydratation post-login).
   *
   * @param body `{ email, password }` ou `{ phoneE164, password }`.
   * @returns `LoginResponse` (`{ user, session }`).
   * @throws `ApiError` — 401 (`auth.mfa_required` OU
   *         `auth.invalid_credentials`), 403 (`auth.user_locked`,
   *         `auth.user_disabled`), 400, 500, etc.
   */
  login: (body: LoginRequest): Promise<LoginResponse> =>
    http.post<LoginResponse>(BFF.auth.login, body),

  /**
   * `POST /api/auth/login/:slug` (BFF) — login org-scoped.
   *
   * **Succès (200)** : cookie `guc_session` posé avec
   * `organization_id = <org.id>` + `LoginWithOrganizationResponse`
   * (inclut `organization`, `isStaff`, `isCustomer`, `needsOnboarding`).
   *
   * **MFA requise (401)** : même comportement que `login()` —
   * le `challengeToken` porte l'`organizationId` signé HMAC, la session
   * finale portera le bon contexte.
   *
   * ⚠️ **`needsOnboarding`** — `true` si l'utilisateur n'est ni staff
   *    ni client de l'org. Le hook `use-login` redirige alors vers
   *    `/me/organizations` au lieu du dashboard.
   *
   * @param slug Slug d'organisation (URL-safe).
   * @param body `{ email, password }` ou `{ phoneE164, password }`.
   * @returns `LoginWithOrganizationResponse` — `LoginResponse` étendu
   *          avec `organization`, `isStaff`, `isCustomer`, `needsOnboarding`.
   * @throws `ApiError` — 404 (`marketplace.organization_not_found`),
   *         401 (`auth.mfa_required`), 403, etc.
   */
  loginByOrg: (slug: string, body: LoginRequest): Promise<LoginWithOrganizationResponse> =>
    http.post<LoginWithOrganizationResponse>(BFF.auth.loginByOrg(slug), body),

  // ══════════════════════════════════════════════════════════════════════════
  // ME / PROFILE (direct backend — session déjà posée par login)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `GET /v1/me` (direct) — profil de l'utilisateur courant.
   *
   * ⚠️ **Session requise** — le cookie `guc_session` doit être posé
   *    (après login ou MFA challenge). Sans cookie → 401
   *    `auth.session_required`.
   *
   * ⚠️ **Usage principal** — appelé juste après `login()` pour
   *    récupérer la session complète (`user` + `organizations`) côté
   *    client sans attendre le round-trip RSC de `router.refresh()`.
   *    Évite le flash `organizations: []` dans la destination
   *    post-login. Voir `use-login.ts` (`onSuccess`).
   *
   * ⚠️ **Différence avec `getSession()`** — `getSession()`
   *    (`@/lib/auth/session`) est server-side (RSC, `React.cache`),
   *    `authApi.me()` est client-side (`http` cross-origin, pas de
   *    cache, re-fetch à chaque appel). Ne pas les confondre.
   *
   * @returns `MeControllerProfileResponse` (= `UserResponse`).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  me: (): Promise<MeControllerProfileResponse> =>
    http.get<MeControllerProfileResponse>(AUTH_BACKEND.me),

  /**
   * `GET /v1/me/organizations` (direct) — organisations accessibles
   * par l'utilisateur courant.
   *
   * ⚠️ **Session requise** — comme `me()`.
   *
   * ⚠️ **Un user peut avoir 2 entrées pour la même org** (`kind=staff`
   *    + `kind=customer`). Utiliser `(id, kind)` comme clé de liste
   *    si déduplication nécessaire au call site.
   *
   * ⚠️ **`items` peut être vide** — `[]` si l'utilisateur n'a aucune
   *    appartenance (compte orphelin, compte fraîchement créé). Cas
   *    normal, pas une erreur.
   *
   * @returns `MyOrganizationsControllerListResponse` (`{ items }`).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  myOrganizations: (): Promise<MyOrganizationsControllerListResponse> =>
    http.get<MyOrganizationsControllerListResponse>(AUTH_BACKEND.myOrganizations),

  /**
   * `GET /v1/me/sessions` (direct) — sessions actives de l'utilisateur.
   *
   * ⚠️ **La session courante est marquée `isCurrent: true`** — c'est
   *    elle qui porte l'`expiresAt` à utiliser pour
   *    `use-refresh.scheduleRefresh()`.
   *
   * ⚠️ **Expiration** — `getSession()` (RSC) appelle le même endpoint
   *    via `serverRequest` pour récupérer l'`expiresAt` de la session
   *    courante (le cookie `guc_session` est opaque).
   *
   * @returns `SessionResponseDto[]` — liste (courante incluse avec
   *          `isCurrent: true`).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  mySessions: (): Promise<SessionResponseDto[]> =>
    http.get<SessionResponseDto[]>(AUTH_BACKEND.mySessions),

  // ══════════════════════════════════════════════════════════════════════════
  // REGISTER (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/register` (direct) — inscription générique.
   *
   * ⚠️ **Pas de cookie** — le compte est créé en
   *    `pending_verification`. Le client doit `verifyContact` puis
   *    `login`.
   *
   * @param body `{ fullName, email?, phoneE164?, password, locale, acceptedConsents }`.
   * @returns `RegisterResponse` (`{ user, challenges? }`).
   * @throws `ApiError` — 409 (`auth.email_taken`, `auth.phone_taken`),
   *         422 (`auth.consent_required`, `auth.password_weak`), etc.
   */
  register: (body: RegisterRequest): Promise<RegisterResponse> =>
    http.post<RegisterResponse>(AUTH_BACKEND.register, body),

  /**
   * `POST /v1/auth/register/:slug` (direct) — inscription org-scoped.
   *
   * Crée le compte + une `business_party` liée à l'org
   * (`is_customer: true`, `signup_source: 'landing'`).
   *
   * ⚠️ **Pas de cookie** — le compte reste `pending_verification`.
   *
   * @param slug Slug d'organisation.
   * @param body Même forme que `register()`.
   * @returns `RegisterForOrgResponse` — `RegisterResponse` étendu avec
   *          `organization` + `businessPartyId`.
   * @throws `ApiError` — 404 (`marketplace.organization_not_found`),
   *         409, 422.
   */
  registerByOrg: (slug: string, body: RegisterRequest): Promise<RegisterForOrgResponse> =>
    http.post<RegisterForOrgResponse>(AUTH_BACKEND.registerByOrg(slug), body),

  // ══════════════════════════════════════════════════════════════════════════
  // MFA CHALLENGE (BFF — pose cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/mfa/challenge` (BFF) — finalise le login MFA.
   *
   * Consomme le `challengeToken` (reçu dans le 401 `auth.mfa_required`)
   * + un code TOTP OU recovery. **Aucune re-validation du mot de passe**
   * — le challenge token prouve que l'étape 1 a réussi.
   *
   * **Succès (200)** : cookie `guc_session` posé + `{ session }`.
   *
   * ⚠️ **Pas d'organisations dans la réponse** — `MfaChallengeResponse`
   *    ne contient QUE `{ session }`. Pour récupérer le profil +
   *    les orgs, appeler `authApi.me()` + `authApi.myOrganizations()`
   *    après (voir `use-mfa-challenge.ts` → `invalidateQueries` +
   *    `router.refresh()`).
   *
   * @param body `{ challengeToken, totpCode }` OU
   *             `{ challengeToken, recoveryCode }`.
   * @returns `MfaChallengeResponse` (`{ session }`).
   * @throws `ApiError` — 401 (`auth.mfa_challenge_expired`,
   *         `auth.mfa_challenge_invalid`, `auth.mfa_challenge_too_many_attempts`,
   *         `auth.mfa_invalid`, `auth.mfa_challenge_fingerprint_mismatch`),
   *         403 (`auth.user_locked`, `auth.user_disabled`).
   */
  mfaChallenge: (body: MfaChallengeRequest): Promise<MfaChallengeResponse> =>
    http.post<MfaChallengeResponse>(BFF.auth.mfaChallenge, body),

  // ══════════════════════════════════════════════════════════════════════════
  // REFRESH (BFF — rotation du cookie `guc_session`)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/refresh` (BFF) — rotation silencieuse de la session.
   *
   * **Succès (200)** : cookie `guc_session` ROTÉ (ancien token invalidé
   * immédiatement) + `RefreshSessionResponse` (`{ session }` avec
   * `expiresAt` prolongé).
   *
   * ⚠️ **Rotation du token** — l'ancien cookie devient invalide côté
   *    backend (`UPDATE user_sessions SET token_hash = <new>`). Le
   *    navigateur applique automatiquement le nouveau `Set-Cookie`
   *    posé par le BFF → transparent pour le client.
   *
   * ⚠️ **Session requise** — pas de session → 401 `auth.session_required`.
   *    Le hook `use-refresh` doit rediriger vers `/login` dans ce cas.
   *
   * ⚠️ **Impact multi-onglets** — la rotation invalide l'ancien token.
   *    Si un autre onglet fait une requête avec l'ancien cookie pendant
   *    la fenêtre de course, il reçoit 401. Mitigation côté client :
   *    orchestrer via leader-election (`localStorage` mutex +
   *    `BroadcastChannel`) — voir `use-refresh.ts`.
   *
   * ⚠️ **Pas de body** — le refresh se base uniquement sur le cookie
   *    (SessionGuard backend valide). Body JSON inutile.
   *
   * @returns `RefreshSessionResponse` (`{ session }` — le token brut
   *          reste dans le cookie, jamais dans le body).
   * @throws `ApiError` — 401 (`auth.session_required` — session
   *         expirée/révoquée → redirect `/login`), 502 (backend
   *         injoignable), 500.
   */
  refresh: (): Promise<RefreshSessionResponse> =>
    http.post<RefreshSessionResponse>(BFF.auth.refresh),

  // ══════════════════════════════════════════════════════════════════════════
  // LOGOUT (BFF — efface cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/logout` (BFF) — déconnexion.
   *
   * Révoque la session courante côté backend ET efface le cookie
   * `guc_session`. **Idempotent** — 200 même si la session était
   * déjà révoquée (`revoked: false`).
   *
   * @param body `{ reason? }` (optionnel — journalisé pour l'audit).
   * @returns `LogoutResponse` (`{ revoked }`).
   * @throws `ApiError` — 401 (`auth.session_required`).
   */
  logout: (body?: LogoutRequest): Promise<LogoutResponse> =>
    http.post<LogoutResponse>(BFF.auth.logout, body),

  // ══════════════════════════════════════════════════════════════════════════
  // VERIFY CONTACT (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/verify-contact` (direct) — valide un code OTP.
   *
   * Consomme le challenge `signup` / `contact_change`. **Ne crée PAS de
   * session** — le client doit `login` après.
   *
   * ⚠️ **Anti-énumération** — un email/téléphone inconnu renvoie la
   *    même erreur `auth.challenge_invalid` qu'un code faux.
   *
   * @param body `{ email?, phoneE164?, code }` (XOR email/phone).
   * @returns `VerifyContactResponse` (`{ verified, userId, alreadyActive, channel }`).
   * @throws `ApiError` — 400 (`auth.challenge_invalid`,
   *         `auth.challenge_expired`, `auth.challenge_attempts_exceeded`,
   *         `auth.challenge_wrong_purpose`).
   */
  verifyContact: (body: VerifyContactRequest): Promise<VerifyContactResponse> =>
    http.post<VerifyContactResponse>(AUTH_BACKEND.verifyContact, body),

  // ══════════════════════════════════════════════════════════════════════════
  // PASSWORD RESET (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/password-reset/request` (direct) — demande reset.
   *
   * **Anti-énumération stricte** — retourne TOUJOURS `200 { ok: true }`,
   * que le compte existe ou non.
   *
   * @param body `{ email?, phoneE164? }` (XOR email/phone).
   * @returns `PasswordResetRequestResponse` (`{ ok: true }`).
   */
  passwordResetRequest: (body: PasswordResetRequest): Promise<PasswordResetRequestResponse> =>
    http.post<PasswordResetRequestResponse>(AUTH_BACKEND.passwordResetRequest, body),

  /**
   * `POST /v1/auth/password-reset/confirm` (direct) — applique reset.
   *
   * Vérifie le code + applique la politique sur `newPassword`.
   * **Révoque TOUTES les sessions de l'utilisateur** côté backend
   * (compromission potentielle). Le client devra se reconnecter.
   *
   * @param body `{ email?, phoneE164?, code, newPassword }`.
   * @returns `PasswordResetConfirmResponse` (`{ ok: true }`).
   * @throws `ApiError` — 400 (`auth.challenge_invalid`,
   *         `auth.password_weak`).
   */
  passwordResetConfirm: (
    body: PasswordResetConfirmRequest,
  ): Promise<PasswordResetConfirmResponse> =>
    http.post<PasswordResetConfirmResponse>(AUTH_BACKEND.passwordResetConfirm, body),

  // ══════════════════════════════════════════════════════════════════════════
  // OAUTH (mixte — authorize = URL redirect, link/unlink/list = direct)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Construit l'**URL d'autorisation OAuth** — à passer à
   * `window.location.href` (browser redirect, PAS un fetch).
   *
   * ⚠️ **Ne PAS utiliser `http`** — le flow OAuth est une navigation
   *    browser (`window.location.assign()`), pas un `fetch()`. Le
   *    backend redirige vers le provider (302), qui redirige ensuite
   *    vers le backend callback, qui redirige vers le frontend.
   *
   * @param provider Nom du provider (`'google' | 'facebook' | 'apple'`).
   * @param opts Optionnel — `{ org?: string }` pour login org-scoped.
   * @returns URL absolue vers le backend (`https://api.guc.cm/v1/auth/oauth/google`).
   *
   * @example
   *   <button onClick={() => {
   *     window.location.href = authApi.oauthAuthorizeUrl('google');
   *   }}>
   *     Se connecter avec Google
   *   </button>
   */
  oauthAuthorizeUrl: (
    provider: OAuthIdentityResponseProvider,
    opts: OAuthAuthorizeOptions = {},
  ): string => {
    const path = `${API.url}${AUTH_BACKEND.oauthAuthorize(provider)}`;
    return opts.org ? `${path}?org=${encodeURIComponent(opts.org)}` : path;
  },

  /**
   * `POST /v1/auth/oauth/:provider/link` (direct) — lie un provider.
   *
   * **Session requise** — le client doit être authentifié (cookie
   * `guc_session` déjà posé). Utilise le flow SPA popup : le frontend
   * fait sa propre OAuth dance dans une popup, récupère `code` + `state`
   * dans l'URL de callback de la popup, POST ce body pour finaliser.
   *
   * ⚠️ **Anti-CSRF strict** — `state.userId` doit matcher `ctx.userId`.
   *    Refus 403 `oauth.state_user_mismatch` sinon.
   *
   * @param provider Nom du provider.
   * @param body `{ code, state }`.
   * @returns `OAuthLinkResponse` (`{ linked: true, identity }`).
   * @throws `ApiError` — 401, 403, 409 (`oauth.already_linked`,
   *         `oauth.identity_linked_elsewhere`), 502, 503.
   */
  oauthLink: (
    provider: OAuthIdentityResponseProvider,
    body: OAuthLinkRequest,
  ): Promise<OAuthLinkResponse> =>
    http.post<OAuthLinkResponse>(AUTH_BACKEND.oauthLink(provider), body),

  /**
   * `DELETE /v1/auth/oauth/:provider/unlink` (direct) — délie un provider.
   *
   * **Session requise** — le client doit être authentifié.
   *
   * ⚠️ **Anti-lockout** — refuse 422 `oauth.last_auth_method` si c'est
   *    le dernier moyen d'authentification (OAuth-only + 1 lien).
   *
   * ⚠️ **Idempotence NON garantie** — 404 `oauth.not_linked` si le
   *    lien n'existe pas.
   *
   * @param provider Nom du provider.
   * @param body `{ reason? }` (optionnel).
   * @returns `OAuthUnlinkResponse` (`{ unlinked: true, provider }`).
   * @throws `ApiError` — 401, 404 (`oauth.not_linked`), 422
   *         (`oauth.last_auth_method`).
   */
  oauthUnlink: (
    provider: OAuthIdentityResponseProvider,
    body: OAuthUnlinkRequest,
  ): Promise<OAuthUnlinkResponse> =>
    http.delete<OAuthUnlinkResponse>(AUTH_BACKEND.oauthUnlink(provider), {
      body,
    }),

  /**
   * `GET /v1/me/oauth/identities` (direct) — liste les liens OAuth.
   *
   * **Session requise** — self-service (user-scoped).
   *
   * ⚠️ **`subject` JAMAIS exposé** — anti-fingerprinting cross-service.
   *
   * @returns `ListOAuthIdentitiesResponseDto` (`{ items }` — 0 à 3).
   * @throws `ApiError` — 401 (`auth.session_required`).
   */
  listOAuthIdentities: (): Promise<ListOAuthIdentitiesResponseDto> =>
    http.get<ListOAuthIdentitiesResponseDto>(AUTH_BACKEND.oauthIdentities),
} as const;

/** Type union des valeurs de retour (utile pour tests). */
export type AuthApi = typeof authApi;
