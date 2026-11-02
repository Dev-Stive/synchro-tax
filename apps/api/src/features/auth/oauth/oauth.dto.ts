/**
 * Rôle : DTOs partagés par TOUS les contrôleurs HTTP de la façade
 * OAuth 2.0 (`/v1/auth/oauth/*` + `/v1/me/oauth/identities`). Centralise :
 *
 *   - les énumérations canoniques (providers supportés, flows) ;
 *   - les schémas Zod des **path params** (`:provider`) ;
 *   - les schémas Zod des **query params** (callback OAuth, listing) ;
 *   - les schémas Zod des **bodies** (link, unlink) ;
 *   - les classes class-validator (uniquement pour OpenAPI) ;
 *   - les types inférés (`z.infer<>`) utilisés dans les use-cases ;
 *   - les schémas de **réponse** (pour `@ApiResponse`).
 *
 * ⚠️ **Périmètre strict** : ce fichier ne contient QUE les DTOs de la
 * façade OAuth. Les DTOs **internes** aux providers (`GoogleProfile`,
 * `FacebookProfile`, `AppleProfile`, `OAuthTokens`, `OAuthState`) restent
 * dans `oauth/providers/*.provider.ts` (contrat interne entre le service
 * et chaque adapter, jamais exposé HTTP).
 *
 * ⚠️ **Providers supportés — alignement DB strict** :
 *    La contrainte CHECK `user_identity_providers_provider_check`
 *    (migration 0002) accepte UNIQUEMENT `{'google', 'facebook', 'apple'}`.
 *    Ajouter un provider exige une migration SQL **et** une mise à jour
 *    de `OAUTH_PROVIDERS` ci-dessous. Un provider hors whitelist →
 *    500 SQLSTATE 23514 au premier INSERT (fail-fast DB).
 *
 * ⚠️ **Trois flows distincts, un seul `:provider` path param** :
 *
 *    1. **Login** (public, non authentifié) :
 *       - `GET /v1/auth/oauth/:provider`              → 302 vers le provider
 *       - `GET /v1/auth/oauth/:provider/callback?code&state`
 *                                                     → 302 vers successRedirectUri
 *       Le backend fait tout : redirect, échange de token, lookup
 *       `user_identity_providers`, création de session + cookie.
 *
 *    2. **Link** (authentifié, depuis les paramètres) :
 *       - `POST /v1/auth/oauth/:provider/link`        body `{ code, state }`
 *       Le frontend a déjà fait son propre OAuth dance (popup), reçoit
 *       `code` + `state` dans l'URL de callback, les POST au backend
 *       pour finaliser la liaison. Le backend valide `state` (HMAC +
 *       Redis nonce usage unique) et `code` (échange de token), puis
 *       INSERT `user_identity_providers` (user_id = ctx.userId).
 *
 *    3. **Unlink** (authentifié) :
 *       - `DELETE /v1/auth/oauth/:provider/unlink`    body `{ reason? }`
 *       Retire le lien. Garde-fou : refuse si c'est le dernier moyen
 *       d'authentification (un user sans mot de passe ne peut PAS
 *       retirer son unique OAuth — sinon compte inaccessible).
 *
 * ⚠️ **Un seul lien par (user, provider) et un seul user par (provider,
 *    subject)** — contraintes DB `UNIQUE (user_id, provider)` et
 *    `UNIQUE (provider, subject)`. Un second link sur le même provider →
 *    409 `oauth.already_linked`. Un subject déjà lié à un autre user →
 *    409 `oauth.identity_linked_elsewhere`.
 *
 * ⚠️ **Le subject n'est JAMAIS exposé dans les réponses publiques** —
 *    identifiant immuable du compte chez le provider (champ `sub`).
 *    Exposer le subject permettrait à un attaquant de corréler les
 *    comptes entre services (fuite de corrélation). Le client
 *    n'utilise QUE `provider` comme clé de liste / désliaison
 *    (`DELETE /:provider/unlink`).
 *
 * ⚠️ **Le `state` est opaque côté client** — HMAC-SHA256 signé par le
 *    backend avec `oauth.stateSecret`, contenu sérialisé `{ nonce,
 *    flow: 'login' | 'link', userId?, expiresAt }` encodé en base64url.
 *    Le client le transporte tel quel (redirect, popup callback, POST).
 *    Validation côté service :
 *      - signature HMAC valide, sinon 400 `oauth.state_invalid` ;
 *      - nonce présent dans Redis, sinon 400 `oauth.state_expired` ;
 *      - nonce supprimé atomiquement (Redis DEL), sinon 400
 *        `oauth.state_already_used` (protection anti-replay).
 *
 * ⚠️ **Codes d'erreur stables émis par le service** (RFC 7807 +
 *    `code` field) :
 *      - `oauth.disabled` (503)              — `OAUTH_ENABLED=false`
 *      - `oauth.provider_unknown` (404)      — provider hors whitelist
 *      - `oauth.provider_disabled` (404)     — provider whitelisté mais
 *        sans `clientId` dans `configuration.oauth.providers.*`
 *      - `oauth.state_invalid` (400)         — signature HMAC invalide
 *      - `oauth.state_expired` (400)         — nonce Redis absent (TTL)
 *      - `oauth.state_already_used` (400)    — nonce consommé (replay)
 *      - `oauth.exchange_failed` (502)       — échange code → token KO
 *      - `oauth.userinfo_failed` (502)       — fetch userinfo KO
 *      - `oauth.email_missing` (422)         — provider n'a pas retourné
 *        d'email (Facebook scope refusé, Apple email masqué)
 *      - `oauth.email_unverified` (422)      — email non vérifié chez le
 *        provider (Google Workspace fraîchement créé)
 *      - `oauth.already_linked` (409)        — ce provider est déjà lié
 *        à cet utilisateur
 *      - `oauth.identity_linked_elsewhere` (409) — ce (provider, subject)
 *        est déjà lié à un AUTRE utilisateur
 *      - `oauth.not_linked` (404)            — unlink sur un provider
 *        non lié
 *      - `oauth.last_auth_method` (422)      — tentative de délier le
 *        dernier moyen d'authentification d'un compte sans mot de passe
 *      - `oauth.callback_cancelled` (302)    — l'utilisateur a refusé le
 *        consentement chez le provider (`error=access_denied`)
 *
 * Dépend de :
 *   - `zod` (validation runtime — source de vérité)
 *   - `@nestjs/swagger` (ApiProperty — OpenAPI)
 *   - `class-validator` (documentation OpenAPI uniquement)
 *
 * Ressources DB touchées : AUCUNE (ce fichier ne fait pas de SQL).
 *
 * À respecter :
 *   - **Zod est la source de vérité.** Les classes class-validator ne
 *     servent qu'à documenter OpenAPI.
 *   - Les bodies sont en `.strict()` — un champ inconnu → 400.
 *   - Le `code` OAuth est opaque (dépend du provider, 20–512 chars) —
 *     ne PAS imposer de format, juste une borne de longueur.
 *   - Le `state` OAuth est opaque (base64url signé) — ne PAS imposer
 *     de format, juste une borne de longueur.
 *   - Ne JAMAIS exposer `subject`, `access_token`, `refresh_token`,
 *     `id_token`, `client_secret`, `private_key` dans les schémas de
 *     réponse.
 *
 * Migrations d'origine : 0002_identity, 0011_row_level_security
 */

import {
  IsBooleanString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { z } from 'zod';
import { UserResponse } from '../users/users.dto';
import { SessionResponseDto } from '../sessions/sessions.dto';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES CANONIQUES (énumérations)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Liste canonique des providers OAuth 2.0 supportés — **alignée sur
 * `user_identity_providers_provider_check`** (migration 0002).
 *
 * ⚠️ **Ajouter un provider exige une migration SQL** — étendre la CHECK
 *    en même temps que cette liste, sinon 500 SQLSTATE 23514 au premier
 *    INSERT dans `user_identity_providers`.
 *
 * ⚠️ **Ordre préservé** — utilisé pour le listing UI des boutons dans
 *    `ListOAuthProvidersResponseDto` (Google d'abord, Facebook ensuite,
 *    Apple en dernier — ordre UX standard des SaaS B2C).
 */
export const OAUTH_PROVIDERS = ['google', 'facebook', 'apple'] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

/**
 * Noms d'affichage canoniques — utilisés pour les boutons OAuth côté
 * frontend (« Se connecter avec Google », « Continuer avec Facebook »,
 * « Se connecter avec Apple »). Le libellé exact (Se connecter /
 * Continuer) est laissé au frontend, mais le nom du provider (Google /
 * Facebook / Apple) est stable.
 */
export const OAUTH_PROVIDER_DISPLAY_NAMES: Record<OAuthProvider, string> = {
  google: 'Google',
  facebook: 'Facebook',
  apple: 'Apple',
} as const;

/**
 * Longueur minimale d'un `code` OAuth retourné par le provider. Les
 * codes OAuth 2.0 sont opaques — l'implémentation exacte varie par
 * provider :
 *   - Google   : ~45 chars base64url.
 *   - Facebook : ~200 chars alphanumériques.
 *   - Apple    : ~50 chars base64url.
 * On impose seulement une borne basse (20) pour rejeter les valeurs
 * manifestement invalides (chaîne vide, « abc »).
 */
export const OAUTH_CODE_MIN = 20;

/**
 * Longueur maximale d'un `code` OAuth. Les codes sont bornés par les
 * providers eux-mêmes (< 512 chars), on garde une marge haute pour
 * tolérer les futurs providers sans changer le DTO.
 */
export const OAUTH_CODE_MAX = 512;

/**
 * Longueur minimale d'un `state` OAuth base64url signé. Notre state
 * interne encode `{ nonce, flow, userId?, expiresAt }` → ~120 chars
 * base64url. On impose 32 (borne défensive contre les states vides ou
 * tronqués).
 */
export const OAUTH_STATE_MIN = 32;

/**
 * Longueur maximale d'un `state` OAuth. Notre state interne ne dépasse
 * jamais 512 chars — un state plus long signale un payload forgé.
 */
export const OAUTH_STATE_MAX = 1024;

/**
 * Longueur maximale du motif de déliaison (`reason`). Cohérent avec les
 * autres DTOs d'audit (motif ≤ 500 chars, ≥ 3 chars après trim).
 */
const UNLINK_REASON_MIN = 3;
const UNLINK_REASON_MAX = 500;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — PATH PARAMS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Path param `:provider` — présent sur tous les endpoints OAuth.
 *
 * ⚠️ **Validé par `ZodValidationPipe` AVANT le handler** — un
 *    provider inconnu (`github`, `microsoft`, `twitter`) est rejeté
 *    400 `VALIDATION_ERROR` par le pipe Zod (`.enum(OAUTH_PROVIDERS)`)
 *    **AVANT** que le service ne puisse tenter un 404 plus fin. Le
 *    controller peut choisir d'utiliser `ParseEnumPipe` de NestJS à la
 *    place pour un message d'erreur plus natif — mais la validation
 *    Zod reste préférable pour la cohérence du contrat d'erreur
 *    (RFC 7807 `VALIDATION_ERROR`).
 *
 * ⚠️ **Distinct du 404 `oauth.provider_disabled`** — un provider
 *    whitelisté mais dont le `clientId` est absent dans
 *    `configuration.oauth.providers.*` passe la validation du path
 *    (enum OK), puis est rejeté par le service avec 404
 *    `oauth.provider_disabled` (message : « provider configuré mais
 *    désactivé »).
 */
export const OAuthProviderParamSchema = z
  .object({
    provider: z.enum(OAUTH_PROVIDERS),
  })
  .strict();

export type OAuthProviderParam = z.infer<typeof OAuthProviderParamSchema>;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — QUERY PARAMS (callback OAuth)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Query params du callback OAuth 2.0 (spec RFC 6749 §4.1.2) —
 * endpoint `GET /v1/auth/oauth/:provider/callback`.
 *
 * Le provider renvoie :
 *   - **succès** : `?code=...&state=...`
 *   - **erreur** : `?error=...&error_description=...&state=...`
 *
 * ⚠️ **`code` XOR `error` — exactement un des deux** — `.refine()`
 *    impose cette contrainte. Ni les deux, ni aucun des deux. Un
 *    provider qui renvoie les deux est buggé (ou un attaquant tente
 *    une attaque) → 400 `VALIDATION_ERROR`.
 *
 * ⚠️ **`error_description` uniquement valide avec `error`** —
 *    `.refine()` refuse un `error_description` sans `error`. Les
 *    providers ne renvoient ce champ qu'en cas d'erreur — un
 *    `error_description` orphelin est un signal d'attaque.
 *
 * ⚠️ **`state` TOUJOURS requis** — même en cas d'erreur. La spec OAuth
 *    exige que le provider renvoie `state` intact. Un `error` sans
 *    `state` est rejeté 400 (le backend ne peut pas valider le CSRF).
 *
 * ⚠️ **`error` — codes RFC 6749 §4.1.2.1** :
 *      - `access_denied`        — l'utilisateur a refusé le consentement.
 *      - `invalid_request`      — paramètre manquant ou invalide.
 *      - `unauthorized_client`  — client_id non autorisé par le provider.
 *      - `unsupported_response_type` — flow non supporté.
 *      - `invalid_scope`        — scope refusé.
 *      - `server_error`         — erreur côté provider.
 *      - `temporarily_unavailable` — provider en maintenance.
 *    On accepte aussi les codes non-standard (Facebook renvoie parfois
 *    `user_cancelled_login` par exemple) — pas de `.enum()` restrictif
 *    sur `error`, juste une borne de longueur.
 */
export const OAuthCallbackQuerySchema = z
  .object({
    code: z
      .string()
      .min(
        OAUTH_CODE_MIN,
        `Code OAuth trop court (min ${OAUTH_CODE_MIN} chars)`,
      )
      .max(OAUTH_CODE_MAX, `Code OAuth trop long (max ${OAUTH_CODE_MAX} chars)`)
      .optional(),
    state: z
      .string()
      .min(
        OAUTH_STATE_MIN,
        `State OAuth trop court (min ${OAUTH_STATE_MIN} chars)`,
      )
      .max(
        OAUTH_STATE_MAX,
        `State OAuth trop long (max ${OAUTH_STATE_MAX} chars)`,
      ),
    error: z.string().trim().min(1).max(80).optional(),
    error_description: z.string().trim().min(1).max(500).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.code) !== Boolean(d.error), {
    message: 'Fournir exactement un des deux : code OU error',
    path: ['code'],
  })
  .refine((d) => d.error_description === undefined || Boolean(d.error), {
    message: "error_description ne peut être fourni qu'avec error",
    path: ['error_description'],
  });

export type OAuthCallbackQuery = z.infer<typeof OAuthCallbackQuerySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — QUERY PARAMS (authorization / initiation)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Query params de `GET /v1/auth/oauth/:provider` — endpoint d'initiation
 * du flow OAuth (redirection 302 vers le provider ou réponse JSON
 * `OAuthAuthorizationResponse` selon `Accept`).
 *
 * **Rôle de `org` — login OAuth par organisation** :
 *
 *    Par défaut, `GET /v1/auth/oauth/:provider` initie un login OAuth
 *    « direct » (sans contexte org). La session résultante ne porte
 *    aucune organisation dans `user_sessions.organization_id`
 *    (colonne `NULL`).
 *
 *    Si `?org=<slug>` est fourni (login depuis `<slug>.guc.cm/login`
 *    ou `/fr/login/<slug>` sur le frontend), le `state` OAuth est
 *    enrichi avec `orgSlug`. Au callback, le use-case résout
 *    l'organisation par slug et ajoute `organization` +
 *    `isStaff` / `isCustomer` / `needsOnboarding` à la réponse
 *    `OAuthSessionResponse`. C'est le **pendant OAuth** du
 *    `LoginByOrgUseCase` (login password org-scoped).
 *
 * ⚠️ **Un seul endpoint, deux modes** — PAS de route séparée
 *    `/v1/auth/oauth/:provider/org/:slug`. Le `?org=` est un query
 *    param optionnel qui bascule le comportement du callback. Décision
 *    d'API : un seul point d'entrée pour le flow login, la spécificité
 *    org est portée par le `state` (qui survit au round-trip provider,
 *    contrairement à un path segment qui serait perdu).
 *
 * ⚠️ **Fallback silencieux au callback** — si `orgSlug` est fourni ici
 *    mais que l'org est introuvable / dépubliée / fermée au moment du
 *    callback (délai entre initiation et retour provider, admin a
 *    dépublishé entre-temps), le use-case **log un warning** et
 *    retourne une session SANS `organization`. Le login réussit quand
 *    même. Un 404 ferait échouer un flow légitime sur une action que
 *    l'utilisateur ne contrôle pas.
 *
 * ⚠️ **Format slug** — `[a-z0-9-]{1,63}` — aligné sur la contrainte
 *    DB `organizations_slug_check` (migration 0024). Un slug
 *    malformé est rejeté 400 `VALIDATION_ERROR` par le pipe Zod
 *    AVANT que le controller ne tente une résolution (fail-fast, pas
 *    de gaspillage de state).
 *
 * ⚠️ **Pas de résolution ici** — le controller se contente de
 *    transmettre `orgSlug` au `OAuthStateService.buildState()`. La
 *    validation d'existence/publi­cation est différée au callback (le
 *    state expire en 10 min par défaut — fenêtre suffisante pour un
 *    round-trip provider MFA).
 *
 * @example
 *   GET /v1/auth/oauth/google                    → login direct
 *   GET /v1/auth/oauth/google?org=acme-cm        → login org-scoped
 *   GET /v1/auth/oauth/facebook?org=acme-cm      → idem, autre provider
 */
export const OAuthAuthorizationQuerySchema = z
  .object({
    /**
     * Slug d'organisation (optionnel) — présent si le login a été
     * initié depuis le landing d'une organisation
     * (`<slug>.guc.cm/login` ou `/fr/login/<slug>`).
     *
     * ⚠️ La résolution `slug → org` a lieu au CALLBACK (pas ici). Un
     *    slug invalide (org inexistante) n'échoue PAS à l'initiation :
     *    le `state` est signé avec le slug, le callback retournera
     *    une session « direct » (sans org) en loggant un warning.
     */
    org: z
      .string()
      .min(1, 'Slug org trop court (min 1)')
      .max(63, 'Slug org trop long (max 63)')
      .regex(
        /^[a-z0-9-]+$/,
        'Slug org invalide (format attendu : [a-z0-9-]{1,63})',
      )
      .optional(),
  })
  .strict();

export type OAuthAuthorizationQuery = z.infer<
  typeof OAuthAuthorizationQuerySchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — BODIES (link / unlink)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Corps de `POST /v1/auth/oauth/:provider/link`.
 *
 * **Flow complet (SPA popup)** :
 *   1. Frontend ouvre un popup vers l'URL d'autorisation du provider
 *      (obtenue via `GET /v1/auth/oauth/:provider` avec `Accept:
 *      application/json` — voir `OAuthAuthorizationResponse`).
 *   2. L'utilisateur consent chez le provider.
 *   3. Le provider redirect vers `<WEB_PUBLIC_URL>/oauth/link/callback
 *      ?code=...&state=...` (page frontend dédiée).
 *   4. Le frontend POST ce body (code + state) au backend.
 *   5. Backend : valide `state` (HMAC + Redis nonce), échange `code` →
 *      tokens, lookup userinfo, INSERT `user_identity_providers`
 *      (user_id = `ctx.userId`), retire le nonce Redis (usage unique).
 *   6. Réponse 200 `{ linked: true, identity: {...} }`.
 *
 * ⚠️ **`state` obligatoire** — c'est la protection CSRF de la
 *    liaison. Sans state valide, un site attaquant pourrait lier SON
 *    propre compte Google à la session de la victime (account
 *    takeover). Le backend rejette 400 `oauth.state_invalid` si le
 *    HMAC ne correspond pas, `oauth.state_expired` si le nonce Redis a
 *    expiré, `oauth.state_already_used` si le nonce a déjà été
 *    consommé.
 *
 * ⚠️ **`state` marqué `flow: 'link'`** — le backend refuse un state
 *    `flow: 'login'` sur ce endpoint (400 `oauth.state_invalid`). Un
 *    state login ne peut être consommé que par le callback login.
 *
 * ⚠️ **Session requise** — `SessionGuard` global doit avoir posé
 *    `ctx.userId`. Absent → 401 `auth.session_required` (le
 *    `PermissionsGuard` skip, mais le service rejette).
 *
 * ⚠️ **Vérifications métier côté service** (pas dans ce schéma) :
 *    - cet utilisateur n'a pas déjà ce provider lié → 409
 *      `oauth.already_linked` (garde SQL UNIQUE(user_id, provider)) ;
 *    - ce (provider, subject) n'est pas déjà lié à un autre user →
 *      409 `oauth.identity_linked_elsewhere` (garde SQL
 *      UNIQUE(provider, subject)).
 *
 * ⚠️ **Pas de `redirectUrl` dans le body** — l'URL de redirection
 *    post-liaison est fixée par le frontend (`/settings/oauth`). La
 *   isser le client fournir une URL arbitraire créerait une faille
 *    open-redirect (un attaquant pourrait rediriger l'utilisateur vers
 *    `evil.com` après la liaison). Si un besoin légitime émerge (deep
 *    linking vers un écran précis), ajouter un champ **validé contre
 *    une whitelist** de chemins (`/settings/oauth`, `/dashboard`, …).
 *
 * @example
 *   { code: '4/0AX4Xf...', state: 'eyJub25jZSI6Ii4uLiJ9.abc...' }
 */
export const OAuthLinkBodySchema = z
  .object({
    code: z
      .string()
      .min(
        OAUTH_CODE_MIN,
        `Code OAuth trop court (min ${OAUTH_CODE_MIN} chars)`,
      )
      .max(
        OAUTH_CODE_MAX,
        `Code OAuth trop long (max ${OAUTH_CODE_MAX} chars)`,
      ),
    state: z
      .string()
      .min(
        OAUTH_STATE_MIN,
        `State OAuth trop court (min ${OAUTH_STATE_MIN} chars)`,
      )
      .max(
        OAUTH_STATE_MAX,
        `State OAuth trop long (max ${OAUTH_STATE_MAX} chars)`,
      ),
  })
  .strict();

export type OAuthLinkBody = z.infer<typeof OAuthLinkBodySchema>;

/**
 * Corps de `DELETE /v1/auth/oauth/:provider/unlink`.
 *
 * Retire le lien OAuth du provider pour l'utilisateur courant. Le
 * provider est dans le path (`:provider`), pas dans le body.
 *
 * ⚠️ **Garde-fou `last_auth_method`** — le service refuse 422 si :
 *    - l'utilisateur n'a AUCUN mot de passe (`users.password_hash IS
 *      NULL`, i.e. compte 100% OAuth) ;
 *    - ET ce provider est son **unique** lien OAuth actif ;
 *    - ET c'est la seule méthode d'authentification disponible.
 *    Sinon l'utilisateur perdrait l'accès à son compte. Message :
 *    « Définissez un mot de passe avant de délier votre dernier moyen
 *    d'authentification. » (code `oauth.last_auth_method`).
 *
 * ⚠️ **`reason` optionnel** — journalisé dans `audit_events.metadata.
 *    reason`. Pas obligatoire côté org admin (l'utilisateur peut
 *    retirer son propre lien sans se justifier). Le motif est
 *    **obligatoire** côté admin plateforme (endpoint séparé, hors
 *    scope V1).
 *
 * ⚠️ **Idempotence NON garantie** — un second unlink sur le même
 *    provider → 404 `oauth.not_linked` (le lien a déjà été retiré). Ce
 *    n'est PAS un no-op 200 (contrairement au force-unpublish côté
 *    plateforme) — la décision d'idempotence est volontairement
 *    stricte : le client doit distinguer « lien retiré » de « lien
 *    déjà absent ».
 *
 * ⚠️ **Session requise** — `ctx.userId` nécessaire (SessionGuard). Le
 *    `subject` côté provider est lu depuis `user_identity_providers`
 *    (pas besoin de le connaître côté client).
 */
export const OAuthUnlinkBodySchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(
        UNLINK_REASON_MIN,
        `Motif trop court (min ${UNLINK_REASON_MIN} chars)`,
      )
      .max(
        UNLINK_REASON_MAX,
        `Motif trop long (max ${UNLINK_REASON_MAX} chars)`,
      )
      .optional(),
  })
  .strict();

export type OAuthUnlinkBody = z.infer<typeof OAuthUnlinkBodySchema>;

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS ZOD — QUERY PARAMS (listing identités liées)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Query params de `GET /v1/me/oauth/identities` — listing des liens
 * OAuth de l'utilisateur courant.
 *
 * ⚠️ **Pas de pagination** — un utilisateur a au plus 3 liens (un par
 *    provider whitelisté : Google + Facebook + Apple). Pas de curseur,
 *    pas de `limit`. Le listing retourne TOUJOURS la liste complète.
 *
 * ⚠️ **`includeRevoked` défaut `false`** — par défaut, seuls les liens
 *    actifs sont retournés. `true` inclut les liens révoqués
 *    (historique — utile pour l'audit « quels comptes ai-je liés dans
 *    le passé ? »). Note : `user_identity_providers` n'a PAS de
 *    colonne `revoked_at` en V1 (un unlink supprime physiquement la
 *    ligne). `includeRevoked` est donc un **placeholder** pour une V2
 *    qui ajouterait du soft-delete côté OAuth — en V1, `true` produit
 *    le même résultat que `false`. Documenté pour stabiliser le
 *    contrat API.
 */
export const ListOAuthIdentitiesQuerySchema = z
  .object({
    includeRevoked: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(false),
  })
  .strict();

export type ListOAuthIdentitiesQuery = z.infer<
  typeof ListOAuthIdentitiesQuerySchema
>;

// ══════════════════════════════════════════════════════════════════════════════
// CLASS-VALIDATOR DTOs — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces classes NE SONT PAS utilisées pour la validation runtime. Le
// `ZodValidationPipe` valide avec les schémas Zod ci-dessus. Les classes
// n'existent que pour `@ApiBody({ type: ... })` et la génération OpenAPI.

/**
 * Classe path param OpenAPI `:provider` — miroir de
 * `OAuthProviderParamSchema`.
 */
export class OAuthProviderParamDto {
  @ApiProperty({
    description:
      'Nom du provider OAuth 2.0. Doit être dans la whitelist DB ' +
      '(`user_identity_providers_provider_check`, migration 0002).',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  @IsIn(OAUTH_PROVIDERS)
  provider!: OAuthProvider;
}

/**
 * Query OpenAPI de `GET /v1/auth/oauth/:provider` — miroir de
 * `OAuthAuthorizationQuerySchema`.
 *
 * ⚠️ **Usage OpenAPI uniquement** — Swagger affiche cette classe pour
 *    documenter le query param optionnel `?org=<slug>` (login
 *    org-scoped). La validation réelle est faite par
 *    `OAuthAuthorizationQuerySchema` (Zod).
 *
 * ⚠️ **Ne contient PAS `provider`** — le `:provider` est un path param
 *    (voir `OAuthProviderParamDto`). L'utiliser en `@ApiQuery` créait
 *    un doublon fantôme dans Swagger (param `provider` affiché à la
 *    fois comme path ET comme query).
 *
 * ⚠️ **Un seul champ `org?: string`** — slug URL-safe optionnel. Si
 *    absent, login OAuth « direct » (sans contexte org). Si présent,
 *    le `state` HMAC-signé embarque `orgSlug`, résolu au callback
 *    par `OAuthCallbackUseCase` (fallback silencieux si org
 *    introuvable / dépubliée / fermée).
 *
 *    Format `[a-z0-9-]{1,63}` — aligné sur la contrainte DB
 *    `organizations_slug_check` (migration 0024). Un slug malformé
 *    est rejeté 400 `VALIDATION_ERROR` par le `ZodValidationPipe`
 *    AVANT le handler.
 */
export class OAuthAuthorizationQueryDto {
  @ApiPropertyOptional({
    description:
      'Slug d’organisation (optionnel). Présent si le login est initié ' +
      'depuis `<slug>.guc.cm/login` ou `/fr/login/<slug>`. Embarqué ' +
      'dans le `state` HMAC-signé, résolu au callback (fallback ' +
      'silencieux si org introuvable / dépubliée). Format : ' +
      '`[a-z0-9-]{1,63}`.',
    minLength: 1,
    maxLength: 63,
    pattern: '^[a-z0-9-]+$',
    example: 'acme-cm',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(63)
  @Matches(/^[a-z0-9-]+$/)
  org?: string;
}

/**
 * Classe query OpenAPI du callback OAuth — miroir de
 * `OAuthCallbackQuerySchema`.
 *
 * ⚠️ **Usage OpenAPI uniquement** — Swagger affiche cette classe pour
 *    documenter les query params `?code=...&state=...`. La validation
 *    réelle est faite par `OAuthCallbackQuerySchema` (Zod) qui gère
 *    correctement le XOR `code` / `error` (impossible à exprimer en
 *    class-validator pur).
 */
export class OAuthCallbackQueryDto {
  @ApiPropertyOptional({
    description:
      "Code d'autorisation OAuth 2.0 (RFC 6749 §4.1.2). Présent en " +
      'cas de succès. Opaque, dépend du provider.',
    minLength: OAUTH_CODE_MIN,
    maxLength: OAUTH_CODE_MAX,
    example: '4/0AX4XfWh...',
  })
  @IsOptional()
  @IsString()
  @MinLength(OAUTH_CODE_MIN)
  @MaxLength(OAUTH_CODE_MAX)
  code?: string;

  @ApiProperty({
    description:
      'State opaque signé HMAC par le backend. TOUJOURS requis, même ' +
      "en cas d'erreur (validation CSRF).",
    minLength: OAUTH_STATE_MIN,
    maxLength: OAUTH_STATE_MAX,
  })
  @IsString()
  @MinLength(OAUTH_STATE_MIN)
  @MaxLength(OAUTH_STATE_MAX)
  state!: string;

  @ApiPropertyOptional({
    description:
      "Code d'erreur RFC 6749 §4.1.2.1 (`access_denied`, " +
      '`server_error`, …) ou code non-standard propre au provider. ' +
      "Présent en cas d'erreur (XOR avec `code`).",
    maxLength: 80,
    example: 'access_denied',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  error?: string;

  @ApiPropertyOptional({
    description:
      "Description lisible de l'erreur (fournie par le provider). " +
      'Uniquement valide avec `error`.',
    maxLength: 500,
    example: 'The user denied the request.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  error_description?: string;
}

/**
 * Corps OpenAPI de `POST /v1/auth/oauth/:provider/link` — miroir de
 * `OAuthLinkBodySchema`.
 */
export class OAuthLinkRequest {
  @ApiProperty({
    description:
      "Code d'autorisation OAuth 2.0 obtenu par le frontend après sa " +
      'propre OAuth dance (popup). Opaque, dépend du provider.',
    minLength: OAUTH_CODE_MIN,
    maxLength: OAUTH_CODE_MAX,
    example: '4/0AX4XfWh...',
  })
  @IsString()
  @MinLength(OAUTH_CODE_MIN)
  @MaxLength(OAUTH_CODE_MAX)
  code!: string;

  @ApiProperty({
    description:
      'State opaque signé HMAC par le backend, obtenu via ' +
      '`GET /v1/auth/oauth/:provider` (Accept: application/json). ' +
      'Requis pour la protection CSRF.',
    minLength: OAUTH_STATE_MIN,
    maxLength: OAUTH_STATE_MAX,
    example: 'eyJub25jZSI6Ii4uLiJ9.abc...',
  })
  @IsString()
  @MinLength(OAUTH_STATE_MIN)
  @MaxLength(OAUTH_STATE_MAX)
  state!: string;
}

/**
 * Corps OpenAPI de `DELETE /v1/auth/oauth/:provider/unlink` — miroir
 * de `OAuthUnlinkBodySchema`.
 */
export class OAuthUnlinkRequest {
  @ApiPropertyOptional({
    description:
      'Motif de la déliaison (optionnel, 3–500 chars). Journalisé dans ' +
      '`audit_events.metadata.reason`.',
    minLength: UNLINK_REASON_MIN,
    maxLength: UNLINK_REASON_MAX,
    example: 'Changement de compte Google personnel.',
  })
  @IsOptional()
  @IsString()
  @MinLength(UNLINK_REASON_MIN)
  @MaxLength(UNLINK_REASON_MAX)
  reason?: string;
}

/**
 * Query OpenAPI de `GET /v1/me/oauth/identities` — miroir de
 * `ListOAuthIdentitiesQuerySchema`.
 */
export class ListOAuthIdentitiesQueryDto {
  @ApiPropertyOptional({
    description:
      'Inclure les liens révoqués (historique). **Placeholder V2** — ' +
      "en V1, `user_identity_providers` n'a pas de colonne " +
      '`revoked_at` (un unlink supprime la ligne). `true` produit le ' +
      'même résultat que `false` en V1.',
    enum: ['true', 'false'],
    default: 'false',
    example: 'false',
  })
  @IsOptional()
  @IsBooleanString()
  includeRevoked?: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS DE RÉPONSE — OPENAPI UNIQUEMENT
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Les réponses ne sont pas validées par Zod au runtime (elles sont
// produites par les use-cases / le service). Ces classes servent à
// documenter `@ApiResponse({ type: … })` et à générer le SDK client.

/**
 * Configuration d'un provider OAuth — telle qu'exposée par
 * `GET /v1/auth/oauth/providers` (endpoint optionnel, à implémenter si
 * le frontend ne peut pas déduire les providers disponibles depuis le
 * code).
 *
 * ⚠️ **Ne contient AUCUN secret** — pas de `clientId`, pas de
 *    `clientSecret`, pas d'endpoint URLs. Le frontend n'a PAS besoin
 *    de ces valeurs (le backend gère tout). Le client a juste besoin de
 *    savoir quels boutons afficher.
 */
export class OAuthProviderConfigResponse {
  @ApiProperty({
    description: 'Nom canonique du provider.',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  provider!: OAuthProvider;

  @ApiProperty({
    description:
      "Nom d'affichage pour les boutons (« Google », « Facebook », " +
      '« Apple »).',
    example: 'Google',
  })
  displayName!: string;

  @ApiProperty({
    description:
      'Vrai si ce provider est **utilisable en production** — c.-à-d. ' +
      '`OAUTH_ENABLED=true` ET `clientId` + `clientSecret` configurés ' +
      'dans `configuration.oauth.providers.<provider>`. Un provider ' +
      'désactivé → son endpoint `GET /v1/auth/oauth/:provider` ' +
      'retournera 404 `oauth.provider_disabled`.',
    example: true,
  })
  enabled!: boolean;
}

/**
 * Réponse de `GET /v1/auth/oauth/providers` (endpoint optionnel).
 *
 * Le frontend affiche un bouton par provider avec `enabled === true`.
 */
export class ListOAuthProvidersResponseDto {
  @ApiProperty({
    description: 'Liste des providers supportés (ordre canonique).',
    type: [OAuthProviderConfigResponse],
  })
  providers!: OAuthProviderConfigResponse[];
}

/**
 * Réponse JSON de `GET /v1/auth/oauth/:provider` **quand le client
 * envoie `Accept: application/json`** (au lieu de la redirection 302
 * par défaut).
 *
 * **Usage** : permet au frontend de gérer lui-même la redirection
 * (popup OAuth, deep linking, etc.) sans subir un 302 que le navigateur
 * suivrait immédiatement.
 *
 * ⚠️ **Le state est opaque et à usage unique** — le client DOIT le
 *    conserver et le renvoyer au backend (dans le callback login ou
 *    dans le body du `POST /link`). Un state perdu = flow OAuth à
 *    recommencer (le nonce Redis expirera après `stateTtlSeconds`).
 *
 * ⚠️ **`authorizationUrl` — URL complète à ouvrir** — le client ouvre
 *    cette URL dans une popup (`window.open`) ou redirige le top-level
 *    (`window.location.href`). Le backend ne suit PAS la redirection
 *    dans ce mode (JSON response). Le flow habituel de redirection
 *    (sans `Accept: application/json`) reste disponible et recommandé
 *    pour le login côté web simple.
 */
export class OAuthAuthorizationResponse {
  @ApiProperty({
    description:
      "URL complète d'autorisation du provider (avec `client_id`, " +
      '`redirect_uri`, `scope`, `state` pré-encodés). À ouvrir telle ' +
      'quelle (popup ou redirection top-level).',
    format: 'uri',
    example:
      'https://accounts.google.com/o/oauth2/v2/auth?client_id=...&redirect_uri=...&state=...',
  })
  authorizationUrl!: string;

  @ApiProperty({
    description:
      'State opaque signé HMAC. À conserver et à renvoyer au backend ' +
      'dans le callback (login) ou le `POST /link` (link). Usage unique.',
    minLength: OAUTH_STATE_MIN,
    maxLength: OAUTH_STATE_MAX,
    example: 'eyJub25jZSI6Ii4uLiJ9.abc...',
  })
  state!: string;
}

/**
 * Représentation d'un lien OAuth actif — **projection publique** de la
 * table `user_identity_providers`.
 *
 * ⚠️ **Le `subject` (champ `sub` du provider) N'EST PAS exposé** —
 *    identifiant immuable du compte chez le provider. L'exposer
 *    permettrait à un attaquant (ou à un autre service) de corréler
 *    les identités entre plateformes. Le client utilise `provider` (et
 *    seulement `provider`) comme clé d'affichage et de désliaison
 *    (`DELETE /:provider/unlink`).
 *
 * ⚠️ **`email` peut être `null`** — cas Facebook (permission `email`
 *    refusée par l'utilisateur) et Apple (`Hide My Email` — Apple ne
 *    retourne PAS d'email réel mais un email relais
 *    `@privaterelay.appleid.com` qui EST retourné si l'utilisateur
 *    l'autorise). Si l'email est totalement absent (Facebook sans
 *    permission), la création du compte a été refusée en amont
 *    (422 `oauth.email_missing`), mais un lien existant peut avoir
 *    perdu son email si l'utilisateur l'a retiré chez le provider —
 *    `null` reste possible.
 *
 * ⚠️ **`displayName` peut être `null`** — Facebook retourne toujours
 *    `name`, Google aussi, Apple UNIQUEMENT au premier login (les
 *    re-logins ne contiennent pas `name`). Le service persiste le
 *    `displayName` au premier link et ne le met plus à jour — `null`
 *    possible pour un lien Apple créé avant l'ajout de la persistance
 *    (V1 edge case).
 */
export class OAuthIdentityResponse {
  @ApiProperty({
    description: 'Nom canonique du provider lié.',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  provider!: OAuthProvider;

  @ApiPropertyOptional({
    description:
      'Email retourné par le provider (vérifié si présent — voir la ' +
      "politique de chaque provider). `null` si le provider n'a pas " +
      "retourné d'email ou si l'utilisateur l'a retiré.",
    nullable: true,
    format: 'email',
    example: 'amina.fotso@gmail.com',
  })
  email!: string | null;

  @ApiPropertyOptional({
    description:
      'Nom affiché retourné par le provider (Google `name`, Facebook ' +
      '`name`, Apple `name` — ce dernier uniquement au premier login).',
    nullable: true,
    example: 'Amina Fotso',
  })
  displayName!: string | null;

  @ApiPropertyOptional({
    description:
      "URL HTTPS de l'avatar (Google `picture`, Facebook " +
      '`picture.data.url` filtrée sur `is_silhouette=false`, Apple ' +
      "n'en fournit pas). `null` si absent ou silhouette par défaut.",
    nullable: true,
    format: 'uri',
    example: 'https://lh3.googleusercontent.com/a/...',
  })
  avatarUrl!: string | null;

  @ApiProperty({
    description: 'Date et heure de la liaison initiale (UTC).',
    format: 'date-time',
    example: '2026-03-15T10:30:00.000Z',
  })
  linkedAt!: string;

  @ApiPropertyOptional({
    description:
      'Date et heure de la dernière utilisation de ce lien (login ' +
      "réussi via ce provider). `null` si le lien n'a jamais servi " +
      'pour un login (ex. lié depuis les paramètres mais pas encore ' +
      'utilisé pour se connecter).',
    format: 'date-time',
    nullable: true,
    example: '2026-06-01T14:22:00.000Z',
  })
  lastUsedAt!: string | null;
}

/**
 * Réponse de `GET /v1/me/oauth/identities` — liste des liens OAuth de
 * l'utilisateur courant.
 *
 * ⚠️ **Pas de pagination** — 3 liens max (un par provider whitelisté).
 *    Triés dans l'ordre canonique de `OAUTH_PROVIDERS`
 *    (Google → Facebook → Apple).
 */
export class ListOAuthIdentitiesResponseDto {
  @ApiProperty({
    description:
      'Liens OAuth actifs (ordre canonique : Google, Facebook, Apple).',
    type: [OAuthIdentityResponse],
  })
  items!: OAuthIdentityResponse[];
}

/**
 * Réponse de `POST /v1/auth/oauth/:provider/link` — succès.
 */
export class OAuthLinkResponse {
  @ApiProperty({
    description: 'Toujours `true` (une erreur est levée sinon).',
    example: true,
    enum: [true],
  })
  linked!: true;

  @ApiProperty({
    description: 'Le lien créé (projection publique complète).',
    type: OAuthIdentityResponse,
  })
  identity!: OAuthIdentityResponse;
}

/**
 * Réponse de `DELETE /v1/auth/oauth/:provider/unlink` — succès.
 */
export class OAuthUnlinkResponse {
  @ApiProperty({
    description: 'Toujours `true` (une erreur est levée sinon).',
    example: true,
    enum: [true],
  })
  unlinked!: true;

  @ApiProperty({
    description: 'Provider dont le lien a été retiré (echo du path).',
    enum: OAUTH_PROVIDERS,
    example: 'google',
  })
  provider!: OAuthProvider;
}

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS DE RÉPONSE — ERREURS OAUTH (RFC 7807 + `code`)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Réponse d'erreur OAuth standardisée — **RFC 7807 Problem Details**
 * étendue avec un champ `code` stable (voir la liste complète des codes
 * dans le JSDoc en tête de fichier).
 *
 * ⚠️ **Le `ProblemDetailsFilter` global produit déjà cette forme** —
 *    cette classe sert à **documenter Swagger** et à générer le SDK
 *    client (typé). Elle n'est PAS instanciée à la main dans les
 *    services (qui lèvent des `HttpException` standard, traduites par
 *    le filtre).
 *
 * ⚠️ **Champs RFC 7807 standards** :
 *    - `type` (URI) — catégorie d'erreur documentée.
 *    - `title` (string) — message court (i18n).
 *    - `status` (number) — code HTTP.
 *    - `detail` (string) — message long (i18n).
 *    - `instance` (URI, optionnel) — chemin de la requête.
 *
 * ⚠️ **Champs custom GUC** :
 *    - `code` (string) — code stable (`oauth.state_invalid`, …),
 *      utilisable côté frontend pour brancher la logique UI.
 *    - `errors` (array, optionnel) — détail des erreurs de validation
 *      (pour `VALIDATION_ERROR` Zod uniquement).
 */
export class OAuthErrorResponse {
  @ApiProperty({
    description: "URI de documentation de la catégorie d'erreur.",
    format: 'uri',
    example: 'https://guc.cm/errors/oauth-state-invalid',
  })
  type!: string;

  @ApiProperty({
    description: 'Message court (i18n).',
    example: 'State OAuth invalide',
  })
  title!: string;

  @ApiProperty({
    description: 'Code HTTP standard.',
    example: 400,
  })
  status!: number;

  @ApiProperty({
    description: 'Message détaillé (i18n).',
    example:
      'La signature HMAC du state ne correspond pas. Le flow OAuth a ' +
      'peut-être été initié par un autre service ou le secret a été ' +
      'rotaté.',
  })
  detail!: string;

  @ApiProperty({
    description:
      "Code d'erreur stable pour la logique frontend. Voir la liste " +
      'exhaustive dans le JSDoc en tête de fichier (`oauth.disabled`, ' +
      '`oauth.state_invalid`, `oauth.already_linked`, etc.).',
    example: 'oauth.state_invalid',
  })
  code!: string;

  @ApiPropertyOptional({
    description: "Chemin de la requête ayant produit l'erreur (RFC 7807 §3.1).",
    format: 'uri',
    example: '/v1/auth/oauth/google/callback',
  })
  instance?: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// SCHÉMAS DE RÉPONSE — CALLBACK OAUTH (login)
// ══════════════════════════════════════════════════════════════════════════════
//
// ⚠️ Ces DTOs sont produits par `OAuthCallbackUseCase` (login) et
//    consommés par le controller `OAuthController.callback()` — qui
//    pose le cookie `guc_session` et redirige 302 vers
//    `oauth.successRedirectUri`. **Le `token` brut n'est JAMAIS dans
//    le body** — le type union `OAuthCallbackResult` (voir plus bas)
//    garantit la séparation type `token` / `response`.

/**
 * Résumé minimal d'une organisation dans la réponse de login OAuth
 * org-scoped — projection de 4 champs utiles au frontend pour
 * personnaliser l'UI post-login (`<slug>.guc.cm/dashboard`).
 *
 * ⚠️ **Anti-leak strict — 4 champs uniquement** — pas de `legalName`
 *    brut (pour `kind=individual`, c'est une PII), pas d'`address`,
 *    pas de `contactEmail`, pas de `taxAuthorityId`, pas de
 *    `verificationStatus`. Un utilisateur authentifié voit ces
 *    informations via `GET /v1/organizations/:id` (autorisation RLS
 *    normale). Le `OAuthSessionResponse.organization` est une
 *    **projection publique minimale** — équivalente à ce qu'un
 *    visiteur non authentifié verrait sur la marketplace.
 *
 * ⚠️ **`displayName` = `COALESCE(tradeName, legalName)`** — cohérent
 *    avec `v_public_organizations` et `LoginByOrgUseCase`. Ne PAS
 *    exposer `legalName` séparément (redondant + anti-leak
 *    `kind=individual`).
 *
 * ⚠️ **`slug` non-null ici** (contrairement à `OrganizationsRow`) —
 *    l'org a passé le filtre `isMarketplacePublic && closedAt === null`,
 *    ce qui implique `slug !== null` (CHECK DB
 *    `organizations_public_needs_slug`). Le typage `string` (non-null)
 *    reflète cette garantie.
 */
export class OAuthOrganizationSummaryDto {
  @ApiProperty({
    description: 'UUID de l’organisation.',
    format: 'uuid',
    example: '11111111-1111-4111-8111-111111111111',
  })
  id!: string;

  @ApiProperty({
    description:
      'Slug URL-safe de l’organisation (unique parmi les orgs publiées ' +
      'actives). Utilisable directement comme sous-domaine frontend ' +
      '(`<slug>.guc.cm`).',
    example: 'acme-cm',
  })
  slug!: string;

  @ApiProperty({
    description:
      'Nom d’affichage (`COALESCE(tradeName, legalName)`). Nom ' +
      'commercial préféré, fallback nom légal.',
    example: 'Acme',
  })
  displayName!: string;

  @ApiPropertyOptional({
    description:
      'URL HTTPS du logo (branding org). `null` si aucun logo ' +
      'configuré. Le frontend affiche un avatar générique dans ce cas.',
    nullable: true,
    format: 'uri',
    example: 'https://cdn.guc.cm/orgs/acme/logo.png',
  })
  logoUrl!: string | null;
}

/**
 * Réponse de login OAuth réussi — session créée (compte existant ou
 * nouveau compte OAuth-only auto-créé).
 *
 * ⚠️ **Le `token` brut n'est PAS dans cette réponse** — le controller
 *    pose le cookie httpOnly `guc_session` et redirige 302 vers
 *    `oauth.successRedirectUri`. Le body JSON de la réponse n'est
 *    JAMAIS rendu au client (le 302 redirige). Cette DTO sert à :
 *      - la documentation OpenAPI (`@ApiResponse({ type: ... })`) ;
 *      - l'éventuel mode `Accept: application/json` (SPA qui pilote
 *        elle-même la redirection — cookie posé via header
 *        `Set-Cookie` sur la réponse JSON).
 *
 *    La séparation `token` / `response` est garantie par le type
 *    `OAuthCallbackResult` (voir plus bas) — le `token` est porté par
 *    la branche `kind: 'session'` en **champ frère**, jamais dans
 *    `response`. Un XSS ne peut PAS lire un cookie httpOnly, mais
 *    lirait un jeton sérialisé dans le body — la séparation est une
 *    défense anti-XSS structurelle.
 *
 * ⚠️ **`isNewUser` — signal UX important** — `true` indique un compte
 *    créé à la volée (OAuth-only signup). Le frontend peut alors
 *    afficher un écran de bienvenue (`/welcome`) avec un tour guidé
 *    des fonctionnalités, plutôt que le dashboard standard. `false`
 *    indique un retour d'un compte existant (afficher `/dashboard`
 *    directement).
 *
 * ⚠️ **Champs `organization` / `isStaff` / `isCustomer` /
 *    `needsOnboarding` — TOUS optionnels ensemble** — présents
 *    UNIQUEMENT si `state.orgSlug` a été fourni à l'initiation ET que
 *    l'org était résolvable au callback. Si `state.orgSlug` est
 *    absent → ces 4 champs sont totalement omis (login direct, pas de
 *    `organization: undefined` explicite dans le body — l'objet JSON
 *    n'a pas la clé).
 *
 *    ⚠️ **Le typage `?` reflète cette absence**, pas un `undefined`
 *       explicite. Côté sérialisation JSON, `undefined` disparaît
 *       (les clés absentes ne sont pas rendues). Côté validation Zod
 *       des clients, `{ ... }` et `{ ..., organization: undefined }`
 *       sont équivalents. Ne pas s'appuyer sur `'organization' in
 *       response` — utiliser `response.organization !== undefined`.
 *
 * ⚠️ **`needsOnboarding` — calculé au callback** — `true` si
 *    l'utilisateur n'est NI staff NI client de l'org ciblée. Le
 *    frontend propose alors une action explicite (« Devenir client
 *    de cette organisation ») via
 *    `POST /v1/me/business-parties/join` (à venir). **Aucune création
 *    automatique** — rejoindre une org est une action consentie
 *    (RGPD).
 */
export class OAuthSessionResponse {
  @ApiProperty({
    description:
      'Profil de l’utilisateur authentifié (sans champs sensibles). ' +
      'Structure identique à `GET /v1/me` (`UserResponse`).',
    type: () => UserResponse,
  })
  user!: UserResponse;

  @ApiProperty({
    description:
      'Session créée (`isCurrent: true`). Structure identique à ' +
      '`GET /v1/me/sessions` (`SessionResponseDto`). Le cookie ' +
      '`guc_session` est posé par le controller — la session est ' +
      'active immédiatement.',
    type: () => SessionResponseDto,
  })
  session!: SessionResponseDto;

  @ApiProperty({
    description:
      '`true` si le compte vient d’être créé par ce callback (OAuth-only ' +
      'signup). `false` si le compte existait déjà et que c’était juste ' +
      'un retour via un lien OAuth déjà établi.',
    example: false,
  })
  isNewUser!: boolean;

  @ApiPropertyOptional({
    description:
      'Organisation du login (présent uniquement si `state.orgSlug` a ' +
      'été fourni à l’initiation ET résolu avec succès au callback). ' +
      'Projection publique minimale (4 champs).',
    type: OAuthOrganizationSummaryDto,
  })
  organization?: OAuthOrganizationSummaryDto;

  @ApiPropertyOptional({
    description:
      '`true` si l’utilisateur est membre staff actif de ' +
      '`organization` (via `organization_memberships`). Présent ' +
      'uniquement si `organization` est présent.',
    example: false,
  })
  isStaff?: boolean;

  @ApiPropertyOptional({
    description:
      '`true` si l’utilisateur est client ou fournisseur de ' +
      '`organization` (via `business_parties.user_id`). Présent ' +
      'uniquement si `organization` est présent.',
    example: true,
  })
  isCustomer?: boolean;

  @ApiPropertyOptional({
    description:
      '`true` si l’utilisateur n’a AUCUNE relation (ni staff, ni ' +
      'client) avec `organization`. Le frontend propose alors une ' +
      'action explicite d’onboarding (`POST /v1/me/business-parties/' +
      'join`). Présent uniquement si `organization` est présent.',
    example: false,
  })
  needsOnboarding?: boolean;
}

/**
 * Type union discriminé retourné par `OAuthCallbackUseCase.execute()`.
 *
 * ⚠️ **Deux branches terminales** :
 *
 *    1. **`kind: 'session'`** — login réussi. Le `token` brut est
 *       porté en **champ frère** de `response` (JAMAIS dans
 *       `response`) — le controller le pose en cookie httpOnly, puis
 *       redirige 302 vers `oauth.successRedirectUri`.
 *
 *    2. **`kind: 'link_required'`** — l'email du profil provider
 *       correspond à un compte GUC existant qui n'a PAS ce provider
 *       lié. **Anti-takeover** : aucun auto-link. Le controller
 *       redirige 302 vers
 *       `<web.publicUrl>/login?oauth_link=<provider>&email=<masked>`.
 *       L'utilisateur doit se connecter par mot de passe, puis lier
 *       OAuth via `POST /v1/auth/oauth/:provider/link`.
 *
 * ⚠️ **Discriminant `kind`** — permet un `switch` exhaustif côté
 *    controller (TypeScript force la gestion des 2 branches). Ajouter
 *    une 3ᵉ branche (ex. `kind: 'mfa_required'`) exigerait un
 *    breaking change du type union — un `console.warn` de
 *    compilation sur tous les `switch` non exhaustifs.
 *
 * ⚠️ **`token` hors de `response`** — décision structurelle. Un
 *    `response.token` serait sérialisable et lisible par un XSS. Un
 *    `result.token` frère de `result.response` permet au controller
 *    de faire :
 *      - `res.cookie('guc_session', result.token, { httpOnly: true, ... })`
 *      - `res.json(result.response)` (sans le token)
 *    Le type rend le bug « oubli de supprimer le token du body »
 *    **impossible à compiler** (le token n'est pas dans `response`).
 *
 * ⚠️ **`maskedEmail` — anti-fingerprinting** — `amina@example.com`
 *    devient `am****@example.com`. Assez pour que l'utilisateur
 *    légitime reconnaisse son email, mais pas assez pour qu'un
 *    attaquant puisse confirmer l'existence d'un compte via un flow
 *    OAuth forgé. La logique de masquage vit dans
 *    `OAuthCallbackUseCase.maskEmail` (helper interne).
 *
 * ⚠️ **Pas de `session` / `user` dans `link_required`** — la branche
 *    `link_required` NE crée PAS de session. L'utilisateur n'est pas
 *    authentifié à ce stade. Le controller doit rediriger vers
 *    `/login` (page publique), pas vers le dashboard.
 */
export type OAuthCallbackResult =
  | {
      kind: 'session';
      /**
       * Jeton brut à poser en cookie httpOnly. **JAMAIS sérialisé
       * dans `response`** — la séparation type est structurelle
       * (anti-XSS).
       */
      token: string;
      /** Corps de la réponse JSON (sans le token). */
      response: OAuthSessionResponse;
    }
  | {
      kind: 'link_required';
      /**
       * Email masqué (`am****@example.com`) — assez pour que
       * l'utilisateur reconnaisse son compte, pas assez pour
       * l'énumération.
       */
      maskedEmail: string;
      /** Provider OAuth impliqué (echo du path). */
      provider: OAuthProvider;
    }
  | {
      kind: 'cancelled';
      /** Code d'erreur du provider (RFC 6749 §4.1.2.1 ou custom). */
      errorCode: string;
      /** Description lisible fournie par le provider (nullable). */
      errorDescription: string | null;
    };
