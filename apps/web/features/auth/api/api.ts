/**
 * Rôle : **Façade API auth** — point d'entrée unique pour tous les
 * appels HTTP de la feature `auth/`. Chaque fonction encapsule :
 *
 *   1. **Le bon chemin** (BFF ou direct backend) selon que le cookie
 *      httpOnly `guc_session` doit être posé/effacé ou non.
 *   2. **La bonne méthode HTTP** (`http.post`, `http.get`, `http.patch`,
 *      `http.delete`).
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
 *      - `me` / `myOrganizations` / `mySessions` (session déjà posée
 *        par login, lecture pure — hydratation post-login) ;
 *      - `changePassword` (session requise, no cookie modifié) ;
 *      - `register` / `registerByOrg` (aucun cookie) ;
 *      - `verifyContact` (valide OTP, pas de session) ;
 *      - `passwordResetRequest` / `passwordResetConfirm` ;
 *      - `oauthAuthorizeUrl` (retourne une URL — browser redirect) ;
 *      - `oauthAuthorizeJson` (session requise, popup link) ;
 *      - `oauthLink` / `oauthUnlink` / `listOAuthIdentities`.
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
 *    `credentials: 'include'` sur chaque requête.
 *
 * ⚠️ **2 méthodes OAuth authorize distinctes** :
 *      - `oauthAuthorizeUrl(provider, opts?)` — **URL absolue** pour
 *        `window.location.href` (flow login, browser redirect, `@Public`
 *        endpoint) ;
 *      - `oauthAuthorizeJson(provider)` — **objet `{ authorizationUrl,
 *        state }`** pour la popup link (session requise, POST endpoint
 *        `/v1/me/oauth/:provider/authorize`).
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
 *   - `hooks/auth/use-login.ts`, `use-register.ts`, `use-mfa-challenge.ts`,
 *     `use-verify-contact.ts`, `use-password-reset.ts`, `use-logout.ts`,
 *     `use-refresh.ts`, `use-change-password.ts`
 *
 *   **OAuth** (`hooks/oauth/` — 4 hooks) :
 *   - `hooks/oauth/use-oauth.ts`, `use-oauth-link.ts`,
 *     `use-oauth-unlink.ts`, `use-apple-sign-in.ts`
 *
 *   **Me** (`hooks/me/` — 5 hooks) :
 *   - `hooks/me/use-profile.ts`, `use-sessions.ts`, `use-devices.ts`,
 *     `use-mfa-factors.ts`, `use-consents.ts`
 *
 *   **Platform** (`hooks/platform/` — 1 hook) :
 *   - `hooks/platform/use-users.ts`
 *
 * Migration d'origine : aucune (façade HTTP pure).
 */

import type {
  ChangePasswordRequest,
  ListOAuthIdentitiesResponseDto,
  LoginRequest,
  LoginResponse,
  LoginWithOrganizationResponse,
  LogoutRequest,
  LogoutResponse,
  MeControllerProfileResponse,
  MeControllerMyPermissionsResponse,
  MfaChallengeRequest,
  MfaChallengeResponse,
  MyOrganizationsControllerListResponse,
  OAuthIdentityResponseProvider,
  OAuthLinkRequest,
  OAuthLinkResponse,
  OAuthUnlinkRequest,
  OAuthUnlinkResponse,
  PasswordResetConfirmRequest,
  PasswordResetVerifyCodeRequest,
  PasswordResetVerifyCodeResponse,
  PasswordResetConfirmResponse,
  PasswordResetRequest,
  PasswordResetRequestResponse,
  PasswordResetResendResponse,
  RefreshSessionResponse,
  RegisterForOrgResponse,
  RegisterRequest,
  RegisterResponse,
  SessionResponseDto,
  VerifyContactRequest,
  VerifyContactResendRequest,
  VerifyContactResendResponse,
  VerifyContactResponse,
  ConfirmTotpRequest,
  EnrollTotpRequest,
  EnrollTotpResponseDto,
  MfaFactorResponseDto,
  RecoveryCodesListResponseDto,
  RegenerateRecoveryCodesRequest,
  RegenerateRecoveryCodesResponseDto,
  RevokeMfaFactorRequest,
  ChangePasswordResponse,
  OAuthAuthorizationResponse,
} from '@workspace/contracts';

import { http } from '@/lib/api/client';
import { API } from '@/lib/constants/config';
import { BFF } from '@/lib/constants/routes';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Options de `oauthAuthorizeUrl()`.
 *
 * `locale` est ajoutée au query param de l'endpoint OAuth afin que
 * l'API conserve la langue de la page si elle doit rediriger en erreur.
 */
export interface OAuthAuthorizeOptions {
  /** Slug d'organisation (login org-scoped via `<slug>.guc.cm`). */
  org?: string;
  /** Locale active du frontend, conservée dans les redirects d'erreur. */
  locale?: string;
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
 * ⚠️ **`me` / `myOrganizations` / `mySessions` — exceptions** — ces
 *    endpoints sont protégés par le cookie `guc_session` (SessionGuard
 *    backend) MAIS ne posent/effacent PAS le cookie. Direct OK.
 *
 * ⚠️ **2 clés `oauthAuthorize*` distinctes** :
 *      - `oauthAuthorize` — flow LOGIN (URL redirect, backend
 *        `@Public()`) ;
 *      - `oauthAuthorizeJson` — flow LINK (popup JSON, session requise).
 */
const AUTH_BACKEND = {
  /** `GET /v1/me` — profil de l'utilisateur courant (session requise). */
  me: '/v1/me',

  /** `GET /v1/me/organizations` — organisations accessibles (session requise). */
  myOrganizations: '/v1/me/organizations',

  /** `GET /v1/me/sessions` — sessions de l'utilisateur courant. */
  mySessions: '/v1/me/sessions',

  /** `PATCH /v1/me/password` — change/définit le mot de passe. */
  changePassword: '/v1/me/password',

  /**
   * `GET /v1/me/permissions?organizationId=X` — permissions effectives
   * dans UNE organisation (`v_user_effective_permissions`, fallback
   * plateforme).
   *
   * ⚠️ **`?organizationId=` REQUIS** — la résolution est org-scoped.
   *    Sans query → `400 Zod`. C'est pour cette raison que `use-login`
   *    et `use-mfa-challenge` itèrent par org (un user peut appartenir
   *    à N orgs) — voir leurs `onSuccess`.
   *
   * ⚠️ **Fail-closed sur org inconnue** — `200 { permissions: [] }`,
   *    pas de 404 (ne pas révéler l'existence d'une org tierce).
   *
   * ⚠️ **Réponse = `{ permissions: string[] }`** — PAS `{ items }`.
   *    Filtrage `isPermission()` côté appelant.
   */
  myPermissions: '/v1/me/permissions',

  // ── MFA factors (user-scoped, session requise) ─────────────────────
  /**
   * `GET /v1/me/mfa/factors` — liste les facteurs MFA du user
   * (confirmed + pending). Self-service, session requise.
   */
  mfaFactors: '/v1/me/mfa/factors',

  /**
   * `POST /v1/me/mfa/factors` — enrôle un nouveau facteur TOTP en
   * statut `pending`. Retourne `{ id, secret, otpauthUrl, qrCodeUrl? }`.
   *
   * ⚠️ **Le facteur est PENDING jusqu'à `mfaConfirm`** — pas utilisable
   *    pour login tant que non confirmé. Un facteur pending orphelin
   *    (jamais confirmé) peut être nettoyé via un cron backend.
   */
  mfaEnroll: '/v1/me/mfa/factors',

  /** `POST /v1/me/mfa/factors/:id/confirm` — valide le TOTP + active le facteur + émet les recovery codes. */
  mfaConfirm: (id: string) => `/v1/me/mfa/factors/${encodeURIComponent(id)}/confirm`,

  /** `DELETE /v1/me/mfa/factors/:id` — révoque un facteur (confirmé ou pending). */
  revokeMfaFactor: (id: string) => `/v1/me/mfa/factors/${encodeURIComponent(id)}`,

  /**
   * `GET /v1/me/mfa/recovery-codes` — métadonnées des codes de secours
   * (count, lastRegeneratedAt — PAS les codes eux-mêmes, hashed en DB).
   */
  recoveryCodes: '/v1/me/mfa/recovery-codes',

  /**
   * `POST /v1/me/mfa/recovery-codes` — régénère les codes de secours.
   * ⚠️ **Invalide les anciens codes** — l'utilisateur doit re-sauvegarder.
   */
  regenerateRecoveryCodes: '/v1/me/mfa/recovery-codes',

  /** `POST /v1/auth/register` — crée un compte `pending_verification`. */
  register: '/v1/auth/register',

  /** `POST /v1/auth/register/:slug` — inscription org-scoped. */
  registerByOrg: (slug: string) => `/v1/auth/register/${encodeURIComponent(slug)}`,

  /** `POST /v1/auth/verify` — valide un code OTP. */
  verifyContact: '/v1/auth/verify',

  /**
   * `POST /v1/auth/verify/resend` — renvoie un code OTP
   * `signup` pour un contact déjà en attente de vérification.
   *
   * ⚠️ **Endpoint à implémenter côté backend** — le frontend est prêt
   *    (voir `authApi.verifyContactResend`), le backend doit :
   *      - vérifier qu'un challenge `signup` actif existe pour le contact ;
   *      - respecter un cooldown 60 s (refus 429 `auth.resend_too_early`) ;
   *      - régénérer le code (`challenge` recréé) ;
   *      - envoyer via gateway SMS/email.
   */
  verifyContactResend: '/v1/auth/verify/resend',

  /** `POST /v1/auth/password-reset/request` — demande reset (anti-énum). */
  passwordResetRequest: '/v1/auth/password-reset/request',

  /**
   * `POST /v1/auth/password-reset/resend-code` — renvoie un code
   * `password_reset` pour un contact déjà en attente.
   *
   * ⚠️ **Endpoint à implémenter côté backend** — le frontend est prêt.
   *    Anti-énumération : doit retourner 200 `{ ok: true }` même si
   *    aucun challenge actif n'existe (idempotent au `request`).
   *    Cooldown 60 s → 429 `auth.resend_too_early`.
   */
  passwordResetResend: '/v1/auth/password-reset/resend-code',

  /**
   * `POST /v1/auth/password-reset/verify-code` — **étape 2** du flow
   * reset (3 étapes). Vérifie le code à 6 chiffres et retourne un
   * `resetToken` HMAC (TTL 10 min) à utiliser à l'étape 3.
   *
   * ⚠️ **Le challenge est CONSOMMÉ** — un 2ᵉ appel avec le même code
   *    échoue (`auth.challenge_invalid`).
   *
   * ⚠️ **Aucun cookie, aucune session** — `@Public`.
   */
  passwordResetVerifyCode: '/v1/auth/password-reset/verify-code',

  /** `POST /v1/auth/password-reset/confirm` — applique nouveau mdp. */
  passwordResetConfirm: '/v1/auth/password-reset/confirm',

  /**
   * `GET /v1/auth/oauth/:provider` — initiation **flow login** (302
   * vers le provider). Consommée par `oauthAuthorizeUrl()` — retourne
   * une URL absolue que le client utilise dans `window.location.href`.
   */
  oauthAuthorize: (provider: OAuthIdentityResponseProvider) => `/v1/auth/oauth/${provider}`,

  /**
   * `POST /v1/me/oauth/:provider/authorize` — génère
   * `{ authorizationUrl, state }` pour **flow link** (popup SPA).
   * Session requise.
   *
   * ⚠️ **POST** (pas GET) — la génération de state crée un nonce Redis
   *    (side effect), donc non-idempotent.
   */
  oauthAuthorizeJson: (provider: OAuthIdentityResponseProvider) =>
    `/v1/me/oauth/${provider}/authorize`,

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
 *    naturellement aux hooks (React Query `onError`).
 */
export const authApi = {
  // ══════════════════════════════════════════════════════════════════════════
  // LOGIN (BFF — pose cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/login` (BFF) — login générique.
   *
   * **Succès (200)** : cookie `guc_session` posé + `{ user, session }`.
   * **MFA requise (401)** : `ApiError` code `auth.mfa_required` +
   * `challengeToken` dans `err.problem` → hook `use-login` redirige
   * vers `/mfa?token=<challengeToken>`.
   *
   * ⚠️ **Pas d'organisations dans la réponse** — appeler `authApi.me()`
   *    + `authApi.myOrganizations()` après (hydratation post-login).
   *
   * @param body `{ email, password }` ou `{ phoneE164, password }`.
   * @returns `LoginResponse` (`{ user, session }`).
   * @throws `ApiError` — 401 (`auth.mfa_required` /
   *         `auth.invalid_credentials`), 403 (`auth.user_locked`,
   *         `auth.user_disabled`), 400, 500.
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
   * ⚠️ **`needsOnboarding`** — `true` si ni staff ni client de l'org.
   *    Le hook `use-login` redirige alors vers `/me/organizations`.
   *
   * @param slug Slug d'organisation (URL-safe).
   * @param body `{ email, password }` ou `{ phoneE164, password }`.
   * @returns `LoginWithOrganizationResponse`.
   * @throws `ApiError` — 404 (`marketplace.organization_not_found`),
   *         401 (`auth.mfa_required`), 403.
   */
  loginByOrg: (slug: string, body: LoginRequest): Promise<LoginWithOrganizationResponse> =>
    http.post<LoginWithOrganizationResponse>(BFF.auth.loginByOrg(slug), body),

  // ══════════════════════════════════════════════════════════════════════════
  // ME / PROFILE (direct backend — session déjà posée par login)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `GET /v1/me` (direct) — profil de l'utilisateur courant.
   *
   * ⚠️ **Session requise** — 401 `auth.session_required` sinon.
   *
   * ⚠️ **Usage** — appelé juste après `login()` pour hydrater
   *    `useAuth().user` côté client (évite le flash `organizations: []`).
   *
   * @returns `MeControllerProfileResponse` (= `UserResponse`).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  me: (): Promise<MeControllerProfileResponse> =>
    http.get<MeControllerProfileResponse>(AUTH_BACKEND.me),

  /**
   * `GET /v1/me/organizations` (direct) — organisations accessibles.
   *
   * ⚠️ **Un user peut avoir 2 entrées pour la même org** (`kind=staff`
   *    + `kind=customer`). Clé de liste = `(id, kind)`.
   *
   * ⚠️ **`items` peut être vide** — cas normal (compte orphelin, compte
   *    fraîchement créé). Pas une erreur.
   *
   * @returns `MyOrganizationsControllerListResponse` (`{ items }`).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  myOrganizations: (): Promise<MyOrganizationsControllerListResponse> =>
    http.get<MyOrganizationsControllerListResponse>(AUTH_BACKEND.myOrganizations),

  /**
   * `GET /v1/me/sessions` (direct) — sessions actives.
   *
   * ⚠️ **La session courante est marquée `isCurrent: true`** — porte
   *    l'`expiresAt` à utiliser pour `use-refresh.scheduleRefresh()`.
   *
   * @returns `SessionResponseDto[]` (courante incluse).
   * @throws `ApiError` — 401 (`auth.session_required`), 500.
   */
  mySessions: (): Promise<SessionResponseDto[]> =>
    http.get<SessionResponseDto[]>(AUTH_BACKEND.mySessions),

  // ══════════════════════════════════════════════════════════════════════════
  // ME / PROFILE (direct backend — session déjà posée par login)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `GET /v1/me/permissions?organizationId=X` (direct) — permissions
   * effectives dans une organisation ciblée.
   *
   * **Session requise** — 401 `auth.session_required` sinon.
   *
   * ⚠️ **`organizationId` OBLIGATOIRE** — sans lui, 400 Zod. Un
   *    utilisateur peut appartenir à N orgs → N appels (voir
   *    `use-login` / `use-mfa-challenge` qui agrègent l'union).
   *
   * ⚠️ **Fail-closed** — org inconnue / fermée / hors périmètre RLS →
   *    `200 { permissions: [] }` (PAS 404). Ne pas révéler l'existence
   *    d'une org tierce.
   *
   * ⚠️ **Réponse = `{ permissions: string[] }`** — filtrer via
   *    `isPermission()` avant d'alimenter un `Set<PermissionCode>`.
   *
   * @param organizationId - UUID de l'organisation cible.
   * @returns `{ permissions: string[] }` — `[]` si aucune perm.
   * @throws `ApiError` — 400 (query invalide), 401
   *         (`auth.session_required`), 500.
   */
  myPermissions: (organizationId: string): Promise<MeControllerMyPermissionsResponse> =>
    http.get<MeControllerMyPermissionsResponse>(
      `${AUTH_BACKEND.myPermissions}?organizationId=${encodeURIComponent(organizationId)}`,
    ),

  // ══════════════════════════════════════════════════════════════════════════
  // PASSWORD (direct backend — session requise)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `PATCH /v1/me/password` (direct) — change ou définit le mot de passe.
   *
   * **2 modes automatiques** :
   *   - **SET** — compte OAuth-only (`password_hash IS NULL`) :
   *     `currentPassword` OMIS ;
   *   - **CHANGE** — compte avec password : `currentPassword` REQUIS.
   *
   * ⚠️ **Révoque les autres sessions** — la session courante est
   *    préservée. Sécurité après compromission suspectée.
   *
   * ⚠️ **Débloque l'unlink** — un utilisateur OAuth-only qui reçoit
   *    422 `oauth.last_auth_method` doit d'abord définir un mot de
   *    passe via cet endpoint.
   *
   * @param body `{ currentPassword?, newPassword }`.
   * @returns `ChangePasswordResponse` — `{ ok, wasFirstPassword,
   *          sessionsRevoked }`.
   * @throws `ApiError` — 400 (`auth.password_weak`,
   *         `auth.password_change_invalid`, `auth.password_change_required`),
   *         401 (`auth.invalid_credentials`).
   */
  changePassword: (body: ChangePasswordRequest): Promise<ChangePasswordResponse> =>
    http.patch<ChangePasswordResponse>(AUTH_BACKEND.changePassword, body),

  // ══════════════════════════════════════════════════════════════════════════
  // REGISTER (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/register` (direct) — inscription générique.
   *
   * ⚠️ **Pas de cookie** — compte en `pending_verification`. Le client
   *    doit `verifyContact` puis `login`.
   *
   * @param body `{ fullName, email?, phoneE164?, password, locale, acceptedConsents }`.
   * @returns `RegisterResponse` (`{ user, challenges? }`).
   * @throws `ApiError` — 409 (`auth.email_taken`, `auth.phone_taken`),
   *         422 (`auth.consent_required`, `auth.password_weak`).
   */
  register: (body: RegisterRequest): Promise<RegisterResponse> =>
    http.post<RegisterResponse>(AUTH_BACKEND.register, body),

  /**
   * `POST /v1/auth/register/:slug` (direct) — inscription org-scoped.
   *
   * Crée le compte + une `business_party` liée à l'org
   * (`is_customer: true`, `signup_source: 'landing'`).
   *
   * ⚠️ **Pas de cookie** — compte reste `pending_verification`.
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
  // MFA FACTORS (direct backend — session requise)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `GET /v1/me/mfa/factors` (direct) — liste les facteurs MFA.
   *
   * ⚠️ **`kind: 'totp'` uniquement aujourd'hui** — les champs `sms`,
   *    `email`, `webauthn` sont réservés au contrat mais pas encore
   *    implémentés côté backend. Filtrer si besoin.
   *
   * @returns `MfaFactorResponseDto[]` — `[]` si aucun facteur.
   * @throws `ApiError` — 401 (`auth.session_required`).
   */
  mfaFactors: (): Promise<MfaFactorResponseDto[]> =>
    http.get<MfaFactorResponseDto[]>(AUTH_BACKEND.mfaFactors),

  /**
   * `POST /v1/me/mfa/factors` (direct) — enrôle un facteur TOTP en
   * statut `pending`. Retourne `{ id, secret, otpauthUrl, qrCodeUrl? }`.
   *
   * ⚠️ **Facteur PENDING** — pas encore actif pour login. Confirmer
   *    via `mfaConfirm(id, { code })` avec un code TOTP généré par
   *    l'authenticator.
   *
   * @param body `{ friendlyName? }` (optionnel — label user-facing).
   * @returns `EnrollTotpResponseDto`.
   * @throws `ApiError` — 401, 409 (`mfa.already_enrolled` si 1 TOTP
   *         actif max), 500.
   */
  mfaEnroll: (body: EnrollTotpRequest = {}): Promise<EnrollTotpResponseDto> =>
    http.post<EnrollTotpResponseDto>(AUTH_BACKEND.mfaEnroll, body),

  /**
   * `POST /v1/me/mfa/factors/:id/confirm` (direct) — valide le premier
   * code TOTP + active le facteur. **Émet les recovery codes one-time**
   * (affichés une seule fois, hashed en DB après).
   *
   * ⚠️ **`recoveryCodes` — one-time display** — à transmettre à
   *    l'utilisateur MAINTENANT. Ne PAS les stocker en cache TanStack
   *    (invalidés immédiatement). Le flow `mfa-enroll-flow` les garde
   *    en state local uniquement.
   *
   * @param id UUID du facteur à confirmer.
   * @param body `{ code }` (code TOTP à 6 chiffres).
   * @returns `{ ok: true, recoveryCodes: string[] }`.
   * @throws `ApiError` — 400 (`mfa.invalid_code`), 401, 404
   *         (`mfa.factor_not_found`), 409 (`mfa.already_confirmed`).
   */
  mfaConfirm: (id: string, body: ConfirmTotpRequest): Promise<MfaFactorResponseDto> =>
    http.post<MfaFactorResponseDto>(AUTH_BACKEND.mfaConfirm(id), body),

  /**
   * `DELETE /v1/me/mfa/factors/:id` (direct) — révoque un facteur
   * MFA. **Idempotent** — 200 si déjà révoqué (`revoked: false`).
   *
   * ⚠️ **Anti-lockout** — refuse 422 `mfa.last_factor` si c'est le
   *    SEUL facteur et que le compte n'a pas de mot de passe (OAuth-only).
   *
   * @param id UUID du facteur à révoquer.
   * @param body `{ reason? }` (optionnel — audit).
   * @returns `{ ok: true, revoked: boolean }`.
   * @throws `ApiError` — 401, 404 (`mfa.factor_not_found`), 422
   *         (`mfa.last_factor`).
   */
  revokeMfaFactor: (id: string, body: RevokeMfaFactorRequest = {}): Promise<MfaFactorResponseDto> =>
    http.delete<MfaFactorResponseDto>(AUTH_BACKEND.revokeMfaFactor(id), {
      body,
    }),

  /**
   * `GET /v1/me/mfa/recovery-codes` (direct) — métadonnées des codes
   * de secours (count, lastRegeneratedAt) — **PAS les codes eux-mêmes**
   * (hashed en DB).
   *
   * @returns `RecoveryCodesListResponseDto`.
   * @throws `ApiError` — 401, 404 (`mfa.no_recovery_codes`).
   */
  listRecoveryCodes: (): Promise<RecoveryCodesListResponseDto> =>
    http.get<RecoveryCodesListResponseDto>(AUTH_BACKEND.recoveryCodes),

  /**
   * `POST /v1/me/mfa/recovery-codes` (direct) — régénère les codes
   * de secours (10 codes par défaut, TTL configurable).
   *
   * ⚠️ **Invalide les ANCIENS codes** — l'utilisateur DOIT re-sauvegarder
   *    les nouveaux. Le backend ne renvoie les codes EN CLAIR qu'UNE
   *    SEULE FOIS (cette réponse).
   *
   * @param body `{ reason? }` (optionnel — audit).
   * @returns `RegenerateRecoveryCodesResponseDto` — `{ codes: string[] }`.
   * @throws `ApiError` — 401, 422 (`mfa.not_enrolled` si aucun TOTP
   *         confirmé).
   */
  regenerateRecoveryCodes: (
    body: RegenerateRecoveryCodesRequest = {},
  ): Promise<RegenerateRecoveryCodesResponseDto> =>
    http.post<RegenerateRecoveryCodesResponseDto>(AUTH_BACKEND.regenerateRecoveryCodes, body),

  // ══════════════════════════════════════════════════════════════════════════
  // MFA CHALLENGE (BFF — pose cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/mfa/challenge` (BFF) — finalise le login MFA.
   *
   * Consomme le `challengeToken` (reçu dans le 401 `auth.mfa_required`)
   * + un code TOTP OU recovery. **Aucune re-validation du mot de passe**.
   *
   * **Succès (200)** : cookie `guc_session` posé + `{ session }`.
   *
   * ⚠️ **Pas d'organisations dans la réponse** — appeler `authApi.me()`
   *    + `authApi.myOrganizations()` après (voir
   *    `use-mfa-challenge.ts`).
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
   * **Succès (200)** : cookie `guc_session` ROTÉ + `RefreshSessionResponse`.
   *
   * ⚠️ **Session requise** — 401 `auth.session_required` sinon. Le
   *    hook `use-refresh` redirige vers `/login` dans ce cas.
   *
   * ⚠️ **Impact multi-onglets** — la rotation invalide l'ancien token.
   *    Orchestrer via leader-election (voir `use-refresh.ts`).
   *
   * @returns `RefreshSessionResponse` (`{ session }`).
   * @throws `ApiError` — 401 (`auth.session_required`), 502, 500.
   */
  refresh: (): Promise<RefreshSessionResponse> =>
    http.post<RefreshSessionResponse>(BFF.auth.refresh),

  // ══════════════════════════════════════════════════════════════════════════
  // LOGOUT (BFF — efface cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /api/auth/logout` (BFF) — déconnexion.
   *
   * Révoque la session côté backend ET efface le cookie `guc_session`.
   * **Idempotent** — 200 même si déjà révoquée (`revoked: false`).
   *
   * @param body `{ reason? }` (optionnel — audit).
   * @returns `LogoutResponse` (`{ revoked }`).
   * @throws `ApiError` — 401 (`auth.session_required`).
   */
  logout: (body?: LogoutRequest): Promise<LogoutResponse> =>
    http.post<LogoutResponse>(BFF.auth.logout, body),

  // ══════════════════════════════════════════════════════════════════════════
  // VERIFY CONTACT (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/verify` (direct) — valide un code OTP.
   *
   * Consomme le challenge `signup` / `contact_change`. **Ne crée PAS de
   * session** — le client doit `login` après.
   *
   * ⚠️ **Anti-énumération** — email/téléphone inconnu → même erreur
   *    `auth.challenge_invalid` qu'un code faux.
   *
   * @param body `{ email?, phoneE164?, code }` (XOR email/phone).
   * @returns `VerifyContactResponse`.
   * @throws `ApiError` — 400 (`auth.challenge_invalid`,
   *         `auth.challenge_expired`, `auth.challenge_attempts_exceeded`,
   *         `auth.challenge_wrong_purpose`).
   */
  verifyContact: (body: VerifyContactRequest): Promise<VerifyContactResponse> =>
    http.post<VerifyContactResponse>(AUTH_BACKEND.verifyContact, body),

  /**
   * `POST /v1/auth/verify/resend` — renvoie un nouveau code
   * `signup` pour un contact en attente.
   *
   * **Backend à implémenter** (voir JSDoc `AUTH_BACKEND.verifyContactResend`).
   * En attendant, le hook `useVerifyContactResend` (à créer côté
   * hooks) retournera 501/404 — le bouton "Renvoyer" du form
   * affichera une erreur claire.
   *
   * @param body `{ email? , phoneE164? }` (XOR).
   * @returns `{ ok: true, resendAvailableAt: string }` — nouvelle
   *          valeur du cooldown.
   * @throws `ApiError` — 400 (XOR), 404 (`auth.no_active_challenge`),
   *         429 (`auth.resend_too_early`), 5xx.
   */
  verifyContactResend: (body: VerifyContactResendRequest): Promise<VerifyContactResendResponse> =>
    http.post<VerifyContactResendResponse>(AUTH_BACKEND.verifyContactResend, body),

  // ══════════════════════════════════════════════════════════════════════════
  // PASSWORD RESET (direct backend — pas de cookie)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * `POST /v1/auth/password-reset/request` (direct) — demande reset.
   *
   * **Anti-énumération stricte** — TOUJOURS `200 { ok: true }`.
   *
   * @param body `{ email?, phoneE164? }` (XOR email/phone).
   * @returns `PasswordResetRequestResponse` (`{ ok: true }`).
   */
  passwordResetRequest: (body: PasswordResetRequest): Promise<PasswordResetRequestResponse> =>
    http.post<PasswordResetRequestResponse>(AUTH_BACKEND.passwordResetRequest, body),

  /**
   * `POST /v1/auth/password-reset/resend-code` — renvoie un nouveau
   * code `password_reset`.
   *
   * **Backend à implémenter** (voir JSDoc `AUTH_BACKEND.passwordResetResend`).
   * Anti-énumération : 200 `{ ok: true }` même si aucun challenge
   * actif n'existe.
   *
   * @param body `{ email? , phoneE164? }` (XOR).
   * @returns `{ ok: true, resendAvailableAt: string }`.
   * @throws `ApiError` — 400 (XOR), 429 (`auth.resend_too_early`), 5xx.
   */
  passwordResetResend: (body: PasswordResetRequest): Promise<PasswordResetResendResponse> =>
    http.post<PasswordResetResendResponse>(AUTH_BACKEND.passwordResetResend, body),

  /**
   * `POST /v1/auth/password-reset/verify-code` (direct) — **étape 2**
   * du flow reset.
   *
   * Vérifie le code à 6 chiffres reçu à l'étape 1 et retourne un
   * `resetToken` (HMAC signé, TTL 10 min). **Ne modifie PAS le mot
   * de passe** — la modification est l'affaire de `passwordResetConfirm`
   * (étape 3).
   *
   * ⚠️ **Le challenge est CONSOMMÉ** — un 2ᵉ appel avec le même code
   *    échoue. Le client DOIT conserver le `resetToken` retourné.
   *
   * ⚠️ **Anti-énumération stricte** — compte inconnu, code faux,
   *    challenge expiré/composé renvoient tous
   *    `400 auth.challenge_invalid` (même forme).
   *
   * @param body `{ email?, phoneE164?, code }` (XOR email/phone).
   * @returns `{ ok: true, resetToken, expiresAt }`.
   * @throws `ApiError` — 400 (`auth.challenge_invalid`,
   *         `auth.challenge_attempts_exceeded`,
   *         `auth.challenge_wrong_purpose`), 5xx.
   */
  passwordResetVerifyCode: (
    body: PasswordResetVerifyCodeRequest,
  ): Promise<PasswordResetVerifyCodeResponse> =>
    http.post<PasswordResetVerifyCodeResponse>(AUTH_BACKEND.passwordResetVerifyCode, body),

  /**
   * `POST /v1/auth/password-reset/confirm` (direct) — applique reset.
   *
   * Vérifie le code + politique sur `newPassword`.
   * **Révoque TOUTES les sessions** côté backend.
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
  // OAUTH (mixte — URL redirect / JSON popup / direct link-unlink-list)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Construit l'**URL d'autorisation OAuth flow LOGIN** — à passer à
   * `window.location.href` (browser redirect, PAS un fetch).
   *
   * ⚠️ **Ne PAS utiliser `http`** — le flow login est une navigation
   *    browser (le navigateur suit les 302 du provider et du backend).
   *    Utiliser `http.get` ne suivrait PAS la redirection comme une
   *    navigation réelle.
   *
   * ⚠️ **Différent de `oauthAuthorizeJson()`** :
   *      - `oauthAuthorizeUrl()` — URL absolue, redirect plein écran,
   *        endpoint `@Public()`, flow login ;
   *      - `oauthAuthorizeJson()` — objet JSON, popup, session
   *        requise, flow link.
   *
   * @param provider Nom du provider (`'google' | 'facebook' | 'apple'`).
   * @param opts Optionnel — `{ org?: string }` pour login org-scoped.
   * @returns URL absolue (`https://api.guc.cm/v1/auth/oauth/google`).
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
    const query = new URLSearchParams();
    if (opts.org) query.set('org', opts.org);
    if (opts.locale) query.set('locale', opts.locale);
    const search = query.toString();
    return search ? `${path}?${search}` : path;
  },

  /**
   * `POST /v1/me/oauth/:provider/authorize` (direct) — génère
   * `{ authorizationUrl, state }` pour le flow **link popup**.
   *
   * ⚠️ **Différent de `oauthAuthorizeUrl()`** — celui-ci retourne une
   *    paire `{ url, state }` que le frontend gère lui-même dans une
   *    popup (`window.open(url)`) avec postMessage au callback.
   *
   * ⚠️ **POST, pas GET** — la génération de state crée un nonce Redis
   *    (side effect), donc non-idempotent.
   *
   * ⚠️ **Session requise** — endpoint `SessionGuard`.
   *
   * @param provider Nom du provider cible.
   * @returns `OAuthAuthorizeJsonResponse` — `{ authorizationUrl, state }`.
   * @throws `ApiError` — 401 (`auth.session_required`), 404
   *         (`oauth.provider_unknown`, `oauth.provider_disabled`).
   */
  oauthAuthorizeJson: (
    provider: OAuthIdentityResponseProvider,
  ): Promise<OAuthAuthorizationResponse> =>
    http.post<OAuthAuthorizationResponse>(AUTH_BACKEND.oauthAuthorizeJson(provider)),

  /**
   * `POST /v1/auth/oauth/:provider/link` (direct) — lie un provider.
   *
   * **Session requise** — le client doit être authentifié. Utilise le
   * flow SPA popup (voir `use-oauth-link.ts`).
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
   * **Session requise**.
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
