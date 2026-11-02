/**
 * Rôle : Construit le document OpenAPI 3.1 à partir des décorateurs Nest
 * (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, DTO Zod via `@nestjs/swagger`),
 * et expose deux helpers :
 *   - `buildOpenApiDocument(app)` : pour la doc live `/docs` en dev.
 *   - `writeOpenApiDocument(app, path)` : pour l'export statique vers
 *     `packages/contracts/openapi.json` (consommé par `openapi-typescript`).
 *
 * ⚠️ **Consolidation post-refonte des modules** — depuis la consolidation
 *    `organizations` / `marketplace` :
 *      - Le tag `marketplace` (ancien) a été **SUPPRIMÉ** — ses 3 routes
 *        publiques (`GET /v1/organizations/marketplace`,
 *        `/marketplace/:slug`, `/marketplace/:slug/lookup`) vivent
 *        maintenant sous le tag `organizations` (le controller
 *        `OrganizationsController` les expose).
 *      - Le tag `platform/marketplace` a été **SUPPRIMÉ** — les 3 routes
 *        de modération (`GET /v1/platform/organizations`,
 *        `PATCH /:id/marketplace/feature`, `POST /:id/marketplace/unpublish`)
 *        vivent maintenant sous `platform/organizations`.
 *      - Le tag `me/permissions` a été **AJOUTÉ** (`MePermissionsController`
 *        existait mais son tag n'était pas déclaré).
 *
 * ⚠️ **Un tag = un contrôleur** (granularité fine), pas une feature
 *    entière. Cette granularité reflète le découpage réel des
 *    contrôleurs — chaque tag correspond à une section Swagger qui a du
 *    sens pour un développeur frontend qui implémente un écran.
 *
 * ⚠️ **Chaque tag déclaré ici DOIT être utilisé par au moins un
 *    contrôleur** via `@ApiTags('…')`. Un tag déclaré mais inutilisé
 *    est silencieusement masqué par Swagger UI (mais pollue le JSON
 *    exporté → SDK clients). Inversement, un `@ApiTags('…')` utilisé
 *    sans déclaration ici apparaît SANS description (fallback = nom du
 *    tag brut) — c'est le bug corrigé par cette régénération.
 *
 * ⚠️ **Ordre des `addTag`** = ordre d'affichage dans Swagger UI.
 *    Regroupé par feature pour la lisibilité :
 *      1. Système (health, metrics)
 *      2. Référentiels (foundational)
 *      3. Auth self-service
 *      4. Admin plateforme
 *      5. Access-control (permissions, rôles)
 *      6. Organisations (incl. marketplace public)
 *      7. Comptabilité
 *      8. Marketplace catalogue
 *      9. Paiements (PREP V2)
 *
 * Dépend de :
 *   - `@nestjs/swagger` (DocumentBuilder, SwaggerModule)
 *   - `apps/api/src/config/configuration.ts` (`http.publicUrl`,
 *     `observability.nodeEnv`)
 *
 * À respecter :
 *   - Titre, version, description depuis `config` (pas de hardcode pour
 *     l'URL ni l'environnement).
 *   - Schémas de sécurité déclarés : `sessionCookie` (httpOnly) et
 *     `bearerApp` (applications tierces).
 *   - Servers : localhost en dev, `publicUrl` en staging/prod.
 *   - Aucun appel DB, aucun effet de bord : purement transformatif.
 *   - L'export fichier est fait par `scripts/generate-openapi.sh`
 *     (hors du process Nest) → `writeOpenApiDocument` est exporté pour
 *     ce script, jamais appelé au runtime HTTP.
 */

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import type { AppConfiguration } from '../../config/configuration';

// ══════════════════════════════════════════════════════════════════════════════
// TAGS — un par contrôleur (granularité fine, alignée sur le code)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Tags OpenAPI — **la liste DOIT correspondre aux `@ApiTags('…')` réellement
 * utilisés dans les contrôleurs**. Voir la JSDoc en tête de fichier pour la
 * règle d'alignement.
 *
 * ⚠️ **`marketplace` et `platform/marketplace` ont été RETIRÉS** — leurs
 *    routes sont maintenant absorbées par `organizations` et
 *    `platform/organizations` respectivement (consolidation refonte).
 *
 * ⚠️ **`me/permissions` a été AJOUTÉ** — `MePermissionsController`
 *    existait mais son tag n'était pas déclaré → endpoints sans
 *    description Swagger.
 *
 * ⚠️ **`payment-providers` conservé en PREP V2** — aucun module Payments
 *    n'est importé dans `AppModule` à ce jour. Le tag ne s'affichera
 *    PAS dans Swagger UI tant qu'aucun contrôleur ne l'utilise
 *    (comportement par défaut Swagger). Le laisser facilite l'ajout
 *    futur (Vague paiements).
 *
 * ⚠️ **Ne pas renommer** un tag sans mettre à jour **tous** les
 *    contrôleurs qui l'utilisent — sinon le tag devient orphelin.
 */
const TAGS: Array<{ name: string; description: string }> = [
  // ═══════════════════════════════════════════════════════════════════
  // SYSTÈME (health, metrics)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'system',
    description:
      'Sondes de santé (`/v1/health/live`, `/v1/health/ready`) et ' +
      'métriques Prometheus (`/v1/metrics`). Endpoints `@Public()` — ' +
      'bypass des 3 guards (Session + Organization + Permissions) via ' +
      'le `PublicGuard`. Destinés aux orchestrateurs Kubernetes ' +
      '(`livenessProbe` / `readinessProbe`) et à Prometheus. ' +
      '`/health/ready` vérifie le pool PostgreSQL, Redis et les 4 ' +
      'services FastAPI (typiquement non-bloquant en dev, bloquant en ' +
      'prod). `/metrics` est protégé par `METRICS_TOKEN` en production ' +
      '(header `Authorization: Bearer <token>`, non vérifié en dev).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // RÉFÉRENTIELS (foundational, certains publics)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'reference/countries',
    description:
      'Référentiel des pays (ISO 3166-1 alpha-2) — 6 pays CEMAC seedés ' +
      'par migration (`001_reference_data.sql`). Lecture seule. ' +
      '`GET /enabled` est `@Public()` (utilisé par le formulaire ' +
      'd’inscription AVANT session) ; les autres routes sont ' +
      'SessionGuard-only. Filtres : `isCemac`, `isOhada`, `isEnabled`, ' +
      '`q` (recherche ILIKE sur nom/code). `default_currency_code` ' +
      '(FK `currencies.code`) pilote la devise proposée par défaut à ' +
      'l’inscription. Codes immuables — un pays retiré est soft-disable ' +
      '(`is_enabled = false`), jamais supprimé.',
  },
  {
    name: 'reference/currencies',
    description:
      'Référentiel des devises (ISO 4217) — seule `XAF` est chargée au ' +
      'lancement (D-019 : FCFA uniquement en V1). Lecture seule. ' +
      '`GET /enabled` est `@Public()` (choix de devise au register) ; ' +
      'les autres routes sont SessionGuard-only. `minor_unit` (0–4) ' +
      'pilote l’arrondi après conversion ; `is_cemac = TRUE` pour XAF. ' +
      'Les codes sont immuables (FK référencée par ' +
      '`organizations.base_currency`, `catalog_items.currency`, ' +
      '`accounting_entries.currency`).',
  },
  {
    name: 'reference/locales',
    description:
      'Langues d’interface disponibles (ISO 639-1) — `fr`, `en`, `es`, ' +
      '`pt`, `ar` seedés. **Toutes les routes sont `@Public()`** — les ' +
      'pages de login et d’inscription doivent lister les langues AVANT ' +
      'que l’utilisateur n’ait une session. `is_rtl = TRUE` pour l’arabe ' +
      '(direction d’écriture droite-à-gauche, à consommer via la ' +
      'propriété CSS `direction: rtl`). `is_default = TRUE` pour `fr` ' +
      '(fallback i18n). Les codes sont immuables — référencés par ' +
      '`users.locale`, `user_consents.document_version`.',
  },
  {
    name: 'reference/tax-authorities',
    description:
      'Administrations fiscales par pays (DGI et équivalents) — 6 ' +
      'administrations CEMAC seedées par migration. Lecture seule, ' +
      'SessionGuard-only (utilisé post-login pour le rattachement fiscal ' +
      'd’une organisation). Filtres : `countryCode`, `kind` ' +
      '(`tax`, `customs`, `social_security`, `treasury`, `other`), ' +
      '`isEnabled`. `code` immuable (FK référencée par ' +
      '`organizations.tax_authority_id`). Un centre de rattachement ' +
      '(`tax-centres`) n’existe jamais sans administration parente.',
  },
  {
    name: 'reference/tax-centres',
    description:
      'Centres de rattachement d’une administration fiscale (centre des ' +
      'grandes entreprises, centre des impôts de rattachement, etc.). ' +
      '**Vide au lancement** (D-007) — à alimenter avec le validateur ' +
      'fiscal. Lecture seule, SessionGuard-only. Filtres : `authorityId` ' +
      '(UUID), `isActive`. Un centre n’existe jamais sans administration ' +
      'parente (FK `tax_authorities.id`). `code` unique par ' +
      'administration. `is_active = false` = centre fermé (nouvelles ' +
      'organisations ne peuvent plus s’y rattacher).',
  },
  {
    name: 'reference/identifier-schemes',
    description:
      'Types d’identifiants officiels par pays (NIU, RCCM, CNPS, etc.) ' +
      '— 6 schémas CEMAC seedés. Lecture seule, SessionGuard-only. ' +
      '`format_regex` n’est exposé que si `formatConfirmed = TRUE` ' +
      '(CHECK DB `identifier_schemes_regex_needs_confirmation`) — tant ' +
      'que le format n’est pas confirmé par une source officielle, ' +
      'aucune validation de format n’est appliquée côté serveur. ' +
      'Filtres : `countryCode`, `kind` (`tax_id`, `registration`, ' +
      '`social_security`, `other`), `isEnabled`. `code` immuable ' +
      '(référencé par `organization_identifiers.scheme_code`).',
  },
  {
    name: 'reference/exchange-rates',
    description:
      'Taux de change historisés (**append-only**, trigger ' +
      '`exchange_rates_append_only` refuse UPDATE/DELETE) + endpoint de ' +
      'conversion `POST /convert` (pure lecture : SELECT du taux le ' +
      'plus récent ≤ date + multiplication, aucune écriture). La parité ' +
      'fixe EUR → XAF (`655.957`) est seedée et **ne doit pas être ' +
      'modifiée** (convention légale). SessionGuard-only. Le sync ' +
      'automatique (BEAC, providers) est déclenché par un worker ' +
      '(`apps/api/src/workers/sync-exchange-rates.cron.ts`, Vague 7) — ' +
      '**pas d’endpoint HTTP de sync** dans ce contrôleur. `POST ' +
      '/convert` est idempotent et non-audité (lecture pure).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // AUTH SELF-SERVICE
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'auth',
    description:
      'Authentification principale — `POST /v1/auth/login` (générique), ' +
      '`POST /v1/auth/login/:slug` (contextualisé par slug ' +
      'd’organisation), `POST /v1/auth/register` (idem), `POST ' +
      '/v1/auth/logout`, `POST /v1/auth/verify-contact` (email/téléphone ' +
      'OTP), `POST /v1/auth/password-reset/request` + `/confirm`, ' +
      '`POST /v1/auth/mfa/challenge` (vérification TOTP). Pose le ' +
      'cookie httpOnly `guc_session` après succès (Secure en prod, ' +
      'SameSite=Lax, `Max-Age=30j`). Les routes `/:slug` permettent un ' +
      'login/register personnalisé depuis le landing d’une organisation ' +
      '(`<slug>.guc.cm`) — le slug est résolu en `organization_id` pour ' +
      'restreindre les comptes candidats à ceux membres actifs de ' +
      'l’org. **Toutes les routes sont `@Public()`** — aucune session ' +
      'préalable requise.',
  },

  {
    name: 'auth/oauth',
    description:
      'Connexion OAuth 2.0 via fournisseurs externes (**Google, ' +
      'Facebook, Apple** — whitelist alignée sur ' +
      '`user_identity_providers_provider_check`, migration 0002). ' +
      '**Login (public)** : `GET /v1/auth/oauth/:provider` (query ' +
      'optionnelle `?org=<slug>` pour login org-scoped, résolu au ' +
      'callback) redirige vers le provider avec un `state` CSRF ' +
      'HMAC-signé + nonce Redis one-shot (TTL 600 s). Le callback ' +
      '`GET /v1/auth/oauth/:provider/callback` consomme le state, ' +
      'échange le code, résout 3 issues : **`session`** (cookie ' +
      '`guc_session` httpOnly + `302` vers `oauth.successRedirectUri`) ; ' +
      '**`link_required`** (email existant sur un compte non lié — ' +
      'anti-takeover, `302` vers `/login?oauth_link=...` pour lier ' +
      'après password) ; **`cancelled`** (refus utilisateur, ' +
      '`302` vers `/login?oauth_cancelled=...`). **Endpoints ' +
      'authentifiés** : `POST /link` (flow SPA popup — anti-CSRF ' +
      'strict `state.userId === ctx.userId`, sinon 403 ' +
      '`oauth.state_user_mismatch`), `DELETE /unlink` (anti-lockout ' +
      '422 `oauth.last_auth_method` si dernier moyen d’auth), ' +
      '`GET /v1/me/oauth/identities` (3 max, `subject` jamais exposé). ' +
      '**`/authorize` et `/callback` sont `@Public()`**. ' +
      '**Config** : `OAUTH_ENABLED=true` + `<PROVIDER>_CLIENT_ID`/`_SECRET` ' +
      '(Apple : `_TEAM_ID` + `_KEY_ID` + `_PRIVATE_KEY` — JWT signé à ' +
      'la volée). Provider sans `clientId` → 404 `oauth.provider_disabled`. ' +
      'Pas d’endpoint `/providers` ni `/refresh` en V1.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // ME (self-service utilisateur)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'me',
    description:
      'Profil self-service du compte authentifié — lecture et mise à ' +
      'jour du profil (`GET/PATCH /v1/me`), gestion des sessions actives ' +
      '(`GET /v1/me/sessions`, `DELETE /v1/me/sessions`, `DELETE ' +
      '/v1/me/sessions/:id`). Toutes les routes exigent `SessionGuard` ' +
      'mais ne sont **PAS org-scoped** (pas de `:organizationId` dans ' +
      'le path) — `OrganizationGuard` et `PermissionsGuard` sont no-op. ' +
      '`PATCH /v1/me` refuse les champs immuables (`email`, ' +
      '`phone_e164`, `status`, `role_id`) — leur modification passe ' +
      'par des workflows dédiés (vérification, reset, changement de ' +
      'rôle). `DELETE /v1/me/sessions` révoque TOUTES les sessions ' +
      'SAUF la courante (l’utilisateur reste connecté sur son appareil).',
  },
  {
    name: 'me/consents',
    description:
      'Consentements RGPD du compte authentifié — acceptation des CGU ' +
      'et du traitement des données personnelles, avec version de ' +
      'document. `GET /v1/me/consents` (listing historique), `POST ' +
      '/v1/me/consents` (nouvelle acceptation). **Table append-only** ' +
      '(audit trail — trigger `user_consents_append_only` refuse ' +
      'UPDATE/DELETE). Pas de révocation possible : seule une nouvelle ' +
      'acceptation d’une version ultérieure peut être enregistrée. ' +
      'Référence `document_version` (ex. `tos-2026-01`, ' +
      '`privacy-2026-01`) — DOIT être synchronisée avec la version en ' +
      'vigueur côté web (`apps/web/app/legal/`). Un consentement ' +
      'manquant empêche l’accès à certains endpoints (validation ' +
      'métier, pas guard technique).',
  },
  {
    name: 'me/devices',
    description:
      'Appareils enregistrés du compte authentifié — `GET /v1/me/devices` ' +
      '(listing), `POST /v1/me/devices` (enregistrement), `PATCH ' +
      '/v1/me/devices/:id` (mise à jour du nom / push token), `POST ' +
      '/v1/me/devices/:id/heartbeat` (touch `last_seen_at`), `DELETE ' +
      '/v1/me/devices/:id` (révocation ciblée), `DELETE /v1/me/devices` ' +
      '(révocation globale sauf device courant). Sert à la révocation ' +
      'ciblée des sessions (via `user_sessions.device_id`) et aux ' +
      'notifications push multi-appareils. **Ne stocke jamais le ' +
      'push token en clair** — hache SHA-256 dans `push_token_hash`, ' +
      'le token original n’est transmis qu’au provider APNs/FCM. Le ' +
      'device courant ne peut PAS être révoqué par `DELETE /v1/me/devices` ' +
      '(revocation collective) — utiliser `DELETE /:id` après avoir ' +
      'désigné un autre device comme courant.',
  },
  {
    name: 'me/mfa/factors',
    description:
      'Facteurs MFA (TOTP) du compte authentifié — `GET ' +
      '/v1/me/mfa/factors` (listing), `POST /v1/me/mfa/factors` ' +
      '(enrôlement : génère un secret + URI `otpauth://` pour QR code), ' +
      '`POST /v1/me/mfa/factors/:id/confirm` (vérification d’un premier ' +
      'code), `DELETE /v1/me/mfa/factors/:id` (révocation). Un seul ' +
      'facteur TOTP actif par compte (index partiel ' +
      "`mfa_factors_one_totp_key WHERE factor_type = 'totp' AND " +
      'confirmed_at IS NOT NULL`). Le secret TOTP est chiffré AES-256-GCM ' +
      'en base (jamais lisible en clair par un admin plateforme). Les ' +
      'codes de secours sont gérés séparément (`me/mfa/recovery-codes`).',
  },
  {
    name: 'me/mfa/recovery-codes',
    description:
      'Codes de secours à usage unique pour la MFA — `GET ' +
      '/v1/me/mfa/recovery-codes` (listing des métadonnées — nombre ' +
      'restant, dates, JAMAIS les codes eux-mêmes), `POST ' +
      '/v1/me/mfa/recovery-codes` (régénération). Les codes en clair ' +
      'sont retournés UNE SEULE FOIS à la création (header ' +
      '`X-Recovery-Codes-Only-Once: true`) puis hachés SHA-256 en base. ' +
      'Régénération = les anciens codes deviennent **immédiatement ' +
      'invalides** (transaction DELETE + INSERT). Aucun endpoint de ' +
      '« récupération » des codes existants — c’est une garantie de ' +
      'sécurité (pas de fuite possible via API).',
  },
  {
    name: 'me/organizations',
    description:
      'Vue « mes organisations » (`GET /v1/me/organizations`) — liste ' +
      'agrégée des organisations accessibles au compte : **staff** ' +
      '(backoffice, via `organization_memberships`), **client** ' +
      '(portail, via `business_parties.user_id` avec `is_customer = ' +
      'TRUE`), **fournisseur** (via `business_parties.user_id` avec ' +
      '`is_supplier = TRUE`). Un compte peut apparaître **DEUX FOIS** ' +
      'pour la même organisation (staff ET client) — utiliser `(id, ' +
      'kind)` comme clé de liste côté frontend. **Pas de pagination** ' +
      '(un compte humain a rarement plus de 50 orgs — perf acceptable ' +
      'en un seul SELECT). Pas de filtre (retourne TOUTES les orgs du ' +
      'user). SessionGuard-only — pas org-scoped.',
  },
  {
    name: 'me/permissions',
    description:
      'Permissions effectives du compte authentifié dans l’organisation ' +
      'courante (`GET /v1/me/permissions`) — lit ' +
      '`v_user_effective_permissions` (vue qui filtre déjà les ' +
      '`access_grants` révoqués, expirés, ou hors période comptable). ' +
      'Retourne `{ permissions: string[], roles: RoleSummary[] }` — les ' +
      'deux listes sont calculées en une seule requête (agrégation). ' +
      '**Utilisé par le frontend** pour masquer les boutons / menus ' +
      'non autorisés AVANT que `PermissionsGuard` ne rejette la requête ' +
      'côté serveur (UX — la vraie sécurité est côté API). SessionGuard-only. ' +
      'Un compte sans membership actif dans `ctx.organizationIds` ' +
      'retourne `{ permissions: [], roles: [] }` (pas d’erreur — ' +
      'sémantique « aucune permission »).',
  },
  {
    name: 'ussd',
    description:
      'Sessions USSD (canal mobile sans internet, opérateurs CEMAC) — ' +
      '`POST /v1/ussd/webhook` : webhook unique opérateur (MTN, ' +
      'Orange), reçoit le payload form-urlencoded opérateur, exécute ' +
      'l’action demandée (menu, saisie), retourne `CON` (continue) ou ' +
      '`END` (terminé). Gestion du dialogue multi-étapes via ' +
      '`context` JSONB. Le numéro de l’abonné est stocké sous forme ' +
      'd’empreinte HMAC (`msisdn_hash`), jamais en clair. La session ' +
      'USSD peut être liée à un compte (`user_id`) ou rester anonyme. ' +
      'Expiration automatique après 3 minutes d’inactivité (worker ' +
      '`UssdSessionCleanupCron`). `@Public()` — pas de session HTTP, ' +
      'authentification via HMAC opérateur en `Authorization` header.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // ADMIN PLATEFORME
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'platform/users',
    description:
      'Administration plateforme des comptes utilisateurs — `GET ' +
      '/v1/platform/users` (listing paginé), `GET ' +
      '/v1/platform/users/:id` (détail), `PATCH /v1/platform/users/:id` ' +
      '(mise à jour), `POST /v1/platform/users/:id/status` (changement ' +
      'de statut actif/suspendu/pending), `POST ' +
      '/v1/platform/users/:id/anonymize` (anonymisation RGPD — remplace ' +
      'email/phone/nom par des valeurs hachées, préserve l’ID pour les ' +
      'FK). Protégé par `PlatformRoleGuard` (local, `@UseGuards`) : un ' +
      'rôle plateforme actif (`platform_admin`, `support_agent`, etc.) ' +
      'est requis. Aucun droit métier n’en découle — accès aux outils ' +
      'plateforme uniquement. `anonymize` est **terminal** (pas de ' +
      '« désanonymisation ») et audité dans `audit_events` ' +
      '(`platform.user_anonymized`).',
  },
  {
    name: 'platform/organizations',
    description:
      'Administration plateforme des organisations — **3 endpoints ' +
      'consolidés** : `GET /v1/platform/organizations` (listing GLOBAL ' +
      'avec filtres fiscaux + curation unifiés, pagination keyset), ' +
      '`PATCH /v1/platform/organizations/:id/marketplace/feature` ' +
      '(curation : `is_featured` + `sort_order`), `POST ' +
      '/v1/platform/organizations/:id/marketplace/unpublish` (retrait ' +
      'forcé avec motif obligatoire, tracé dans `audit_events`). ' +
      '**⚠️ Permissions multiples** — `list` exige ' +
      '`platform.manage_users` ET `platform.manage_marketplace` (AND — ' +
      'l’endpoint accepte les filtres fiscaux ET curation). Les 2 ' +
      'mutations exigent `platform.manage_marketplace` uniquement. ' +
      'Segment `/marketplace/` conservé sur les mutations — il explicite ' +
      'que l’action touche le côté marketplace de l’org (curation, ' +
      'visibilité publique), pas son profil fiscal. Toutes les actions ' +
      'écrivent dans `audit_events` ' +
      '(`marketplace.organization_featured`, ' +
      '`marketplace.organization_force_unpublished`), même en cas de ' +
      'no-op idempotent (tentative tracée).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // ACCESS-CONTROL (permissions, rôles)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'access/permissions',
    description:
      'Catalogue des permissions atomiques — source de vérité du ' +
      'système d’autorisation (référencée par ' +
      '`v_user_effective_permissions`). `GET /v1/access/permissions` ' +
      '(listing, tout authentifié), `GET /v1/access/permissions/catalog` ' +
      '(groupées par domaine sémantique), `GET ' +
      '/v1/access/permissions/:code` (détail), `POST ' +
      '/v1/access/permissions`, `PATCH /v1/access/permissions/:code`, ' +
      '`DELETE /v1/access/permissions/:code` (écriture — ' +
      '`PlatformRoleGuard`). Code format `^[a-z_]+\\.[a-z_]+$` (ex. ' +
      '`organization.read`, `members.manage`). **Ne jamais modifier un ' +
      'code existant** (casserait les rôles assignés) — créer un ' +
      'nouveau code et déprécier l’ancien (champ `deprecated_at`, prévu ' +
      'V2). Ajouts/modifications pilotés par l’ajout de features ' +
      '(rare) — les permissions vivent dans les seeds migrations, pas ' +
      'dans l’application runtime.',
  },
  {
    name: 'access/roles',
    description:
      'Rôles d’organisation ou de plateforme. Deux types : **système** ' +
      '(`is_system = TRUE`, `organization_id = NULL`, seedés par ' +
      'migration — immuables) et **custom** (org-scoped, créés/modifiés ' +
      'par les admins de l’organisation avec `members.manage`). Routes : ' +
      '`GET /v1/access/roles` (listing), `GET /v1/access/roles/system` ' +
      '(rôles système uniquement), `GET /v1/access/roles/org/:organizationId` ' +
      '(rôles custom d’une org), `GET /v1/access/roles/:id`, `POST ' +
      '/v1/access/roles`, `PATCH /v1/access/roles/:id`, `DELETE ' +
      '/v1/access/roles/:id`, `PUT /v1/access/roles/:id/permissions` ' +
      '(bulk transactionnel — remplace toutes les permissions du rôle). ' +
      '**Lecture SessionGuard-only** (tout authentifié peut lister pour ' +
      'construire l’UI d’attribution). **Écriture des custom** via ' +
      '`PermissionsGuard` (`members.manage`), **écriture des rôles ' +
      'système** via `PlatformRoleGuard`. Un rôle système ne peut être ' +
      'ni modifié ni supprimé (409).',
  },
  {
    name: 'access/role-permissions',
    description:
      'Association rôle ↔ permission — **lecture seule en HTTP**. Pas ' +
      'de `POST`/`DELETE` unitaire : la modification passe exclusivement ' +
      'par `PUT /v1/access/roles/:id/permissions` (bulk transactionnel ' +
      'DELETE + INSERT — sémantique « remplace l’état complet »). Ce ' +
      'tag documente l’endpoint de lecture `GET ' +
      '/v1/access/roles/:roleId/permissions` et le schéma de réponse ' +
      'partagé avec `access/roles`. La sémantique bulk évite les races ' +
      'conditions et garantit que l’UI peut envoyer un diff sans risque ' +
      'de perdre une permission ajoutée entre-temps.',
  },
  {
    name: 'access/platform-roles',
    description:
      'Attribution de rôles plateforme (`platform_role_assignments`) — ' +
      'qui peut accéder aux outils admin plateforme (`platform/users`, ' +
      '`platform/organizations`, via `PlatformRoleGuard`). `GET ' +
      '/v1/access/platform-roles` (listing), `GET ' +
      '/v1/access/platform-roles/:id` (détail), `POST ' +
      '/v1/access/platform-roles` (attribution), `DELETE ' +
      '/v1/access/platform-roles/:id` (révocation). Motif obligatoire ' +
      '(≥ 5 chars, journalisé dans `audit_events.metadata.reason`). ' +
      'Unicité `(user_id, role_id)` active via index partiel ' +
      '`platform_role_assignments_active_key` — une seconde assignation ' +
      '→ 409 (révoquer l’ancienne d’abord). `DELETE` = révocation ' +
      'sémantique (`@HttpCode(200)`, retourne la row avec `revoked_at` ' +
      'renseigné — pas de hard delete, append-only pour l’audit). ' +
      '**Sensible** : `PlatformRoleGuard`-only en lecture ET écriture. ' +
      'Aucun droit métier n’en découle — uniquement les outils ' +
      'plateforme.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // ORGANISATIONS (admin org-scoped + marketplace public consolidé)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'organizations',
    description:
      'Administration d’une organisation — **10 endpoints couvrant ' +
      'profil, branding, publication marketplace, ET les 3 routes ' +
      'publiques du marketplace consolidées**. **Org-scoped** : ' +
      '`POST /v1/organizations` (création, sans permission), `GET ' +
      '/v1/organizations/:organizationId` (lecture, ' +
      '`organization.read`), `PATCH /:organizationId` + `PATCH ' +
      '/:organizationId/branding` (mise à jour, ' +
      '`organization.update`), `POST /:organizationId/publish` + `POST ' +
      '/:organizationId/unpublish` (publication marketplace, ' +
      '`marketplace.publish`), `DELETE /:organizationId` (soft-close ' +
      'terminal, `organization.update`). **Public `@Public()`** : `GET ' +
      '/v1/organizations/marketplace` (listing orgs publiées avec ' +
      'curseur 3-tuple mixed-direction), `GET ' +
      '/v1/organizations/marketplace/:slug` (fiche publique + ' +
      'catalogue optionnel), `GET ' +
      '/v1/organizations/marketplace/:slug/lookup` (branding minimal ' +
      'pour pages login — payload < 1 KB, TTL cache 60 s). **Le tag ' +
      '`marketplace` n’existe plus** — ses 3 routes ont été absorbées ' +
      'ici. `isFeatured`/`sortOrder` NON modifiables par l’org admin ' +
      '(contrôlés par la plateforme via `platform/organizations`). ' +
      '`kind`/`countryCode`/`baseCurrency` immuables après création.',
  },
  {
    name: 'organization/identifiers',
    description:
      'Identifiants officiels d’une organisation (NIU, RCCM, CNPS, ' +
      'etc.) — CRUD avec vérification (résultat + source). Routes : ' +
      '`GET /v1/organizations/:organizationId/identifiers` (listing), ' +
      '`POST` (création), `PATCH /:identifierId` (mise à jour), ' +
      '`DELETE /:identifierId` (soft-disable), `POST ' +
      '/:identifierId/verify` (vérification asynchrone via ' +
      '`VerifyIdentifierUseCase`). Un seul identifiant **actif** par ' +
      'schéma et par organisation (contrainte DB ' +
      '`organization_identifiers_scheme_unique`). Un seul marqué ' +
      '`is_primary = TRUE` (index partiel). L’endpoint `verify` met à ' +
      'jour le résultat et écrit une ligne d’audit dans ' +
      '`organization_verifications` (append-only). Les modifications ' +
      'd’un identifiant vérifié réinitialisent son statut à ' +
      '`unverified` (re-validation requise).',
  },
  {
    name: 'organization/verifications',
    description:
      'Historique **append-only** des vérifications d’identité, NIU et ' +
      'activité. Routes : `GET ' +
      '/v1/organizations/:organizationId/verifications` (listing ' +
      'paginé), `POST` (soumission d’un dossier manuel), `GET ' +
      '/latest/:checkType` (dernière vérification d’un type — alimente ' +
      'les widgets de statut du tableau de bord). **Aucun ' +
      'PATCH/DELETE** — une correction = une nouvelle ligne (trigger ' +
      '`organization_verifications_append_only`). `checkedBy` est ' +
      'déduit de `source` (`manual_review` → user authentifié, ' +
      '`integration` → null). Types de check : `identity`, `niu`, ' +
      '`activity`, `tax_status`. Le résultat peut être `passed`, ' +
      '`failed`, `pending`, `error` — chaque transition est une ' +
      'nouvelle ligne.',
  },
  {
    name: 'organization/memberships',
    description:
      'Appartenance staff d’un utilisateur à une organisation. Routes : ' +
      '`GET /v1/organizations/:organizationId/memberships` (listing ' +
      'paginé), `PATCH /:membershipId` (bascule `active ↔ suspended`), ' +
      '`DELETE /:membershipId` (révocation terminale). **Pas de POST** ' +
      '— la création passe EXCLUSIVEMENT par ' +
      '`AcceptInvitationUseCase` (consentement RGPD + jeton HMAC ' +
      'vérifié + transaction atomique). Permissions : `members.read` ' +
      '(GET) / `members.manage` (PATCH/DELETE). Le dernier `org_owner` ' +
      'ne peut pas être révoqué (trigger DB ' +
      '`organization_memberships_keep_owner` → SQLSTATE 23514 → 409) — ' +
      'il faut d’abord promouvoir un autre membre. La révocation ' +
      'révoque aussi tous les `access_grants` actifs de l’utilisateur ' +
      'dans l’org (trigger DB).',
  },
  {
    name: 'access/grants',
    description:
      'Attribution de rôles supplémentaires à un membre — avec ' +
      '**périmètre de période comptable** (`period_from`/`period_to`) ' +
      'et **durée de validité** (`valid_until`). Routes : `GET ' +
      '/v1/organizations/:organizationId/access/grants` (listing), ' +
      '`POST ' +
      '/v1/organizations/:organizationId/memberships/:membershipId/access/grants` ' +
      '(attribution), `DELETE ' +
      '/v1/organizations/:organizationId/access/grants/:grantId` ' +
      '(révocation). Le rôle doit être org-scoped (custom de cette org ' +
      'OU système) — un rôle plateforme est refusé (400). ' +
      '**Idempotence stricte** (index unique partiel ' +
      '`access_grants_active_key`) — un doublon actif identique → 409. ' +
      'La révocation passe par `RevokeAccessUseCase` (audit trail ' +
      '`audit_events.metadata` — `revokedBy`, `revokeReason`). Permet ' +
      'une séparation fine des pouvoirs (un `accountant` avec grant ' +
      'limité à janvier-mars uniquement).',
  },
  {
    name: 'invitations',
    description:
      'Invitations admin à rejoindre une organisation (staff / client / ' +
      'fournisseur). Routes : `GET ' +
      '/v1/organizations/:organizationId/invitations` (listing), `GET ' +
      '/:invitationId` (détail), `POST` (création), `PATCH ' +
      '/:invitationId` (mise à jour — champs limités), `DELETE ' +
      '/:invitationId` (révocation). **Le jeton HMAC-SHA256 est ' +
      'retourné EN CLAIR une seule fois à la création** ' +
      '(`CreateInvitationResponse.token` + `previewUrl`) — après ce ' +
      'retour, aucune API ne permet de le récupérer (à re-générer en ' +
      'révoquant + recréant). **Anti-doublon** : une seule invitation ' +
      '`pending` par contact (email OU téléphone) — un second envoi → ' +
      '409. Champs immuables après création (`kind`, contacts, ' +
      '`role_id`) — pour changer, révoquer + recréer. Expiration ' +
      'configurable (défaut 7 jours).',
  },
  {
    name: 'invitations-public',
    description:
      'Endpoints publics d’invitation — accessibles AVANT authentification ' +
      '(preview) ou depuis un compte authentifié (accept). `GET ' +
      '/v1/invitations/:token/preview` est `@Public()` (anonyme, bypass ' +
      'des 3 guards) — retourne les métadonnées de l’org invitante + ' +
      'rôle proposé + expiration, SANS exposer le contact complet ' +
      '(masqué `a***@example.com`). `POST /v1/invitations/:token/accept` ' +
      'exige `SessionGuard` ET que l’email/téléphone du compte ' +
      'corresponde à celui de l’invitation (anti-fuite, 403 sinon). ' +
      'Consommation atomique du jeton via `markAccepted` (bypass RLS, ' +
      '`WHERE accepted_at IS NULL`) — évite les doubles acceptations ' +
      'concurrentes. L’acceptation crée automatiquement le ' +
      '`organization_membership` (staff) OU le `business_party` ' +
      '(client/fournisseur) selon `kind`.',
  },
  {
    name: 'fiscal-years',
    description:
      'Exercices fiscaux d’une organisation. Routes : `GET ' +
      '/v1/organizations/:organizationId/fiscal-years` (listing), ' +
      '`POST` (ouverture), `POST /:fiscalYearId/close` (clôture — ' +
      'permission `accounting.close_period` distincte de ' +
      '`organization.update`). Période `[from, to)` (fin exclusive, ' +
      'sémantique `daterange` PostgreSQL). **Pas de PATCH** — immuable ' +
      'après création (une correction passe par une écriture comptable ' +
      'tracée, pas par une modification de la ligne fiscale). ' +
      '**Chevauchement refusé** (contrainte EXCLUDE gist ' +
      '`fiscal_years_no_overlap` → 409). La clôture d’un exercice clôt ' +
      'implicitement toutes ses périodes comptables (contrainte OHADA) ' +
      '— opération terminale, non réversible. Ouverture = permission ' +
      '`organization.update`, clôture = `accounting.close_period` ' +
      '(séparation des pouvoirs — le comptable clôture, l’admin ouvre).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // COMPTABILITÉ
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'accounting/categories',
    description:
      'Catégories de recettes et de dépenses propres à une organisation ' +
      '— CRUD complet (`GET`, `GET /:id`, `POST`, `PATCH /:id`, ' +
      '`DELETE /:id`). Une catégorie est soit `income`, soit `expense` ' +
      '(`kind` immuable après création). Référencée par les écritures ' +
      'comptables (`accounting_entries.category_id`). **Pas de ' +
      'catégories globales** — toujours org-scoped (le plan comptable ' +
      'de chaque org est indépendant). `DELETE` = soft-disable ' +
      '(`is_active = false`) — les écritures référençantes ne sont PAS ' +
      'supprimées (FK NO ACTION). Permissions : `accounting.read` / ' +
      '`accounting.write`.',
  },
  {
    name: 'accounting/entries',
    description:
      'Écritures comptables de trésorerie (UC-03) — recettes et ' +
      'dépenses. Routes : `GET /v1/accounting/entries` (listing + ' +
      'filtres date/catégorie/montant/statut), `GET ' +
      '/entries/dashboard` (agrégations mensuelles), `GET ' +
      '/entries/duplicates` (détection doublons potentiels), `GET ' +
      '/entries/:id` (détail), `POST` (création), `POST ' +
      '/:id/validate` (bascule `draft → validated`), `POST ' +
      '/:id/correct` (écriture de correction — crée une nouvelle ligne ' +
      'liée via `corrects_entry_id`), `POST /:id/cancel` (annulation ' +
      'tracée). **Une écriture sortie du brouillon est immuable** — ' +
      'toute modification passe par une écriture de correction tracée ' +
      '(`corrects_entry_id` + `correction_reason`). Les transitions de ' +
      'statut sont contrôlées par `state_transitions` (trigger DB). ' +
      'Les écritures validées alimentent les déclarations fiscales ' +
      '(module `declarations`, V2). `Idempotency-Key` supporté (via ' +
      'l’`IdempotencyInterceptor` global).',
  },
  {
    name: 'accounting/periods',
    description:
      'Périodes comptables d’une organisation — `GET ' +
      '/v1/accounting/periods` (listing), `GET /:id` (détail), `POST` ' +
      '(ouverture), `POST /:id/close` (clôture). Périodes ouvertes ou ' +
      'clôturées, **sans chevauchement** (contrainte EXCLUDE gist ' +
      '`accounting_periods_no_overlap`). Une période clôturée refuse ' +
      'toute nouvelle validation d’écriture sans correction tracée ' +
      '(trigger DB). La clôture est **terminale** (aucune réouverture ' +
      '— décision V1). La clôture d’un exercice fiscal clôt ' +
      'implicitement toutes ses périodes comptables (contrainte OHADA ' +
      '— la clôture fiscale est plus large que la clôture comptable).',
  },
  {
    name: 'accounting/business-parties',
    description:
      'Clients et fournisseurs d’une organisation — **une seule table** ' +
      'avec deux flags `is_customer` / `is_supplier` (un tiers peut être ' +
      'les deux à la fois). Routes : `GET ' +
      '/v1/accounting/business-parties` (listing), `GET /:id` (détail), ' +
      '`POST` (création), `PATCH /:id` (mise à jour), `DELETE /:id` ' +
      '(soft-disable). Un tiers peut être lié à un compte utilisateur ' +
      '(`user_id` nullable) : dans ce cas le compte voit ses propres ' +
      'factures/paiements via RLS, mais n’a AUCUN droit sur ' +
      'l’organisation (pas de `organization_membership` créé ' +
      'automatiquement). **Unicité** `(organization_id, ' +
      'identifier_hash)` — un même NIU/RCCM ne peut pas être enregistré ' +
      'deux fois dans la même org (évite les doublons de facturation). ' +
      '`DELETE` = soft-disable (`is_active = false`) — les factures ' +
      'référençantes restent lisibles (FK NO ACTION).',
  },
  {
    name: 'accounting/document-sequences',
    description:
      'Compteurs de numérotation documentaire (factures, écritures, ' +
      'déclarations) — un compteur par `(organization_id, key, year)`. ' +
      'Route unique : `GET /v1/accounting/document-sequences/peek` ' +
      '(aperçu du PROCHAIN numéro sans incrémenter — utile pour ' +
      'l’affichage avant validation). **Incrément atomique via ' +
      '`next_sequence_value`** (fonction SQL `SECURITY DEFINER`) — pas ' +
      'de trou même en cas d’échec de la transaction appelante. Pas ' +
      'd’endpoint HTTP d’incrément (le service métier appelle la ' +
      'fonction SQL dans sa propre transaction). Format configurable ' +
      'par `key` (`FA-2026-0001`, `EC-2026-0001`, etc.) — la longueur ' +
      'du padding est paramétrable dans `document_sequences`.',
  },

  // ═══════════════════════════════════════════════════════════════════
  // MARKETPLACE — CATALOGUE (6 sous-domaines)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'marketplace/catalog-items',
    description:
      'Catalogue produits et services — **org-scoped, jamais global**. ' +
      '**Admin** (org authentifiée) : `GET /v1/marketplace/catalog-items` ' +
      '(listing), `GET /:id` (détail), `POST` (création), `PATCH /:id` ' +
      '(mise à jour), `DELETE /:id` (soft-disable — 204). **Public** ' +
      '(anonyme, `@Public()`) : `GET ' +
      '/v1/marketplace/:slug/catalog-items` (liste des produits d’UNE ' +
      'org publiée, résolue par slug), `GET ' +
      '/v1/marketplace/:slug/catalog-items/:itemSlug` (fiche détail ' +
      'avec galerie + attributs agrégés). **Il n’existe PAS d’endpoint ' +
      'public global `GET /v1/marketplace/catalog-items`** — la ' +
      'marketplace est un annuaire d’orgs, pas un Amazon GUC (fuite ' +
      'concurrentielle évitée). `kind` (`product`/`service`) et ' +
      '`currency` immuables après création. `sku` unique par ' +
      'organisation (insensible à la casse via `sku_normalized`). ' +
      '`metadata` JSONB libre (max 8 Ko), `tags[]` pour la recherche. ' +
      'Images multiples via `catalog_item_images` (trigger DB sync ' +
      '`catalog_items.image_url` avec l’image `is_primary = TRUE`).',
  },
  {
    name: 'marketplace/categories',
    description:
      'Catégories hiérarchiques de produits d’une organisation — CRUD ' +
      'org-scoped. Routes : `GET /v1/marketplace/categories/tree` ' +
      '(arbre récursif via `WITH RECURSIVE`, `includeInactive` + ' +
      '`maxDepth`), `GET /categories` (listing plat paginé keyset ' +
      '`sortOrder ASC, name ASC, id ASC`), `GET /categories/:id` ' +
      '(détail), `POST /categories` (création), `PATCH /categories/:id` ' +
      '(mise à jour — **cycle detection** via `wouldCreateCycle` avant ' +
      'UPDATE, cycle → 422), `DELETE /categories/:id` (soft-disable — ' +
      '**200 avec body**, le service retourne la row désactivée). Une ' +
      'catégorie a un `parent_id` optionnel (auto-référence, pas de ' +
      'cycle via CHECK DB `product_categories_no_self_parent` + ' +
      'détection applicative), un `code` unique par org, une image et ' +
      'une icône de couverture pour la vitrine marketplace. `code` ' +
      'immuable (référence stable pour exports/webhooks). Utilisées ' +
      'par `catalog_items.category_id` pour les filtres de la page ' +
      'marketplace de l’org.',
  },
  {
    name: 'marketplace/attributes',
    description:
      'Attributs produits d’une organisation — **définitions ' +
      'org-scoped** + **valeurs par article**. Définitions : ' +
      '`GET /v1/marketplace/attribute-definitions` (listing), `GET ' +
      '/:id` (détail), `POST` (création), `PATCH /:id` (mise à jour), ' +
      '`DELETE /:id` (soft-disable — 200 avec body). Valeurs : `GET ' +
      '/v1/marketplace/catalog-items/:itemId/attributes` (listing), ' +
      '`PUT /catalog-items/:itemId/attributes/:definitionId` (upsert ' +
      'idempotent), `DELETE /catalog-items/:itemId/attributes/:definitionId` ' +
      '(hard delete — 204). Une définition a un `code` unique par org ' +
      '(immuable — référence stable dans `v_public_catalog_items.attributes`), ' +
      'un `value_type` (`text`, `number`, `color`, `select`, ' +
      '`multiselect`, `boolean` — immuable), des `possible_values` ' +
      'JSONB pour les types `select`/`multiselect` (validés par Zod ' +
      'contre `value_type`). Les valeurs sont stockées dans ' +
      '`catalog_item_attribute_values.value` (JSONB, max 2 Ko) — la ' +
      'forme dépend du `value_type`. Alimente les formulaires ' +
      'dynamiques du frontend via `product_types.attribute_hints` ' +
      '(référentiel global).',
  },
  {
    name: 'marketplace/images',
    description:
      'Galerie multi-images par article — CRUD org-scoped, rattaché à ' +
      'un `catalog_item_id`. Routes : `GET ' +
      '/v1/marketplace/catalog-items/:itemId/images` (galerie complète ' +
      'triée `position ASC`, pas de pagination — 21 max), `POST ' +
      '/catalog-items/:itemId/images` (création — `position` obligatoire ' +
      '0..20), `PUT /catalog-items/:itemId/images/reorder` ' +
      '(réordonnancement atomique via `SET CONSTRAINTS DEFERRED` — ' +
      'nécessite la migration V2 `DEFERRABLE`), `GET ' +
      '/catalog-items/:itemId/images/:id` (détail), `PATCH ' +
      '/catalog-items/:itemId/images/:id` (mise à jour — `isPrimary` ' +
      'exclu, utiliser `/primary`), `DELETE ' +
      '/catalog-items/:itemId/images/:id` (hard delete — 204), `POST ' +
      '/catalog-items/:itemId/images/:id/primary` (bascule primaire — ' +
      '**200 pas 201**, action idempotente). **Au plus une image ' +
      '`is_primary = TRUE` par article** (index partiel). Le trigger DB ' +
      '`catalog_item_images_sync` maintient `catalog_items.image_url` ' +
      'aligné sur l’image primaire (NULL si aucune) — ne jamais ' +
      'modifier `image_url` directement, toujours passer par `POST ' +
      '/images/:id/primary`.',
  },
  {
    name: 'marketplace/product-types',
    description:
      'Référentiel **GLOBAL** des types de produits (t-shirt, téléphone, ' +
      'légume…) — 28 types seedés par migration `0018` (mode, ' +
      'électronique, alimentaire, cosmétique, service, digital). Routes : ' +
      '`GET /v1/marketplace/product-types` (listing paginé simple ' +
      '`limit` + `offset` — 28 rows stables, pas de curseur), `GET ' +
      '/product-types/:code` (détail par code snake_case). **Read-only ' +
      'en HTTP** — `REVOKE INSERT/UPDATE/DELETE` en DB (migration ' +
      '0021), ajouts/retraits via migration SQL dédiée (jamais par ' +
      'l’application). Chaque type a un `scope` métier (fashion, food, ' +
      'electronics…) et des `attribute_hints` JSONB (ex. ' +
      '`{"size":"select","color":"color"}`) que le frontend utilise ' +
      'pour construire le formulaire initial quand l’utilisateur ' +
      'sélectionne ce type. **`@Public()`** — utile AVANT session pour ' +
      'le formulaire de suggestion IA. `isActive` default `true` ' +
      'appliqué côté service (`undefined → true`), pas par Zod.',
  },
  {
    name: 'marketplace/suggestions',
    description:
      'Assistant IA de classification de produit — aide l’admin à ' +
      'déterminer le type de produit et les attributs à partir d’une ' +
      'description textuelle et/ou d’images. Routes : `POST ' +
      '/v1/marketplace/suggestions/suggest` (**201 Created** — vraie ' +
      'création, INSERT `product_type_suggestions`), `POST ' +
      '/suggestions/:id/accept` (**200 OK** — action terminale, ' +
      '`accepted = TRUE`), `POST /suggestions/:id/reject` (**200 OK** — ' +
      'action terminale, `accepted = FALSE`), `GET /suggestions` ' +
      '(historique paginé keyset — filtres `accepted` tri-state ' +
      '`true`/`false`/`pending`, `hasSuggestion`, `suggestedTypeCode`, ' +
      '`search`). L’appel LLM est fait par `SuggestProductTypeUseCase` ' +
      '(dépendance `LlmService` — provider OpenAI-compatible ou mock si ' +
      '`MARKETPLACE_AI_ENABLED = false`). **Fallback silencieux** en ' +
      'cas d’échec LLM (timeout, quota, JSON invalide) — suggestion ' +
      'vide tracée (`suggestedTypeCode = null`, `confidence = null`), ' +
      '201 toujours retourné. **Décision terminale** — une suggestion ' +
      'ne peut être acceptée/refusée qu’UNE fois (409 ' +
      '`suggestions.already_resolved` au second appel). Payload borné : ' +
      '`inputText` 1–500 chars, `inputImages` URLs HTTPS uniquement ' +
      '(0–5). Aucune donnée sensible. Consomme des tokens LLM (rate ' +
      'limiting par org prévu V2).',
  },

  // ═══════════════════════════════════════════════════════════════════
  // PAIEMENTS (PREP V2 — aucun module PaymentsModule importé à ce jour)
  // ═══════════════════════════════════════════════════════════════════

  {
    name: 'payment-providers',
    description:
      '**[PREP V2 — module non encore importé]** Prestataires de ' +
      'paiement (MTN MoMo, Orange Money, Stripe, etc.) — listing des ' +
      'providers actifs, configuration sandbox/production, capacités ' +
      'activées (paiement entrant, payout, remboursement). Un provider ' +
      'réel exige une connexion d’intégration confirmée ' +
      '(`integration_connections` du module `integrations`) ; le ' +
      'provider sandbox est signalé (`is_sandbox = TRUE`, reçus marqués ' +
      'en conséquence). Protégé par `PlatformRoleGuard` (gestion ' +
      'plateforme uniquement). **Ce tag n’affichera RIEN dans Swagger ' +
      'UI tant qu’aucun contrôleur ne l’utilise** (comportement par ' +
      'défaut — tags vides masqués). Conservé ici pour préparation du ' +
      'module paiements (Vague 9).',
  },
];

// ══════════════════════════════════════════════════════════════════════════════
// BUILD
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Construit le document OpenAPI 3.1 depuis l'application Nest.
 *
 * @param app Application Nest initialisée (après `NestFactory.create`)
 * @returns Document OpenAPI prêt pour `SwaggerModule.setup` ou `writeFileSync`
 */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = app.get(ConfigService<AppConfiguration, true>);
  const publicUrl = config.get('http.publicUrl', { infer: true });
  const nodeEnv = config.get('observability.nodeEnv', { infer: true });

  const builder = new DocumentBuilder()
    .setTitle('GUC API')
    .setDescription(
      'API du Guichet Unique des Contribuables — gestion comptable, ' +
        'fiscale et documentaire pour les contribuables camerounais et ' +
        'CEMAC.',
    )
    .setVersion('0.1.0')
    .setContact('GUC', 'https://guc.cm', 'support@guc.cm')
    .setLicense('Propriétaire GUC', 'https://guc.cm/licence')
    // Serveurs : dev (localhost) + prod (publicUrl)
    .addServer('http://localhost:3001', 'Développement local')
    .addServer(publicUrl, nodeEnv === 'production' ? 'Production' : 'Staging')
    // Sécurité : cookie httpOnly (utilisateurs) + Bearer (applications)
    .addCookieAuth(
      'guc_session',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'guc_session',
        description:
          'Session utilisateur (httpOnly, Secure en prod, SameSite=Lax). ' +
          'Posé par POST /v1/auth/login. Rotation automatique toutes les ' +
          '15 min. Le jeton est stocké en base sous forme d’empreinte ' +
          'SHA-256 (`user_sessions.token_hash`).',
      },
      'sessionCookie',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT-like',
        description:
          'Jeton d’application (OAuth 2.0 avec PKCE S256). Émis par ' +
          'POST /v1/oauth/token. Portées limitées à `granted_scopes` — ' +
          'l’en-tête `X-App-Scopes` permet de réduire la portée par ' +
          'requête (sous-ensemble strict).',
      },
      'bearerApp',
    );

  // Déclare les 42 tags dans l'ordre (détermine l'ordre d'affichage UI).
  for (const tag of TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  const documentConfig = builder.build();
  const document = SwaggerModule.createDocument(app, documentConfig);

  return document;
}

// ══════════════════════════════════════════════════════════════════════════════
// EXPORT STATIQUE (utilisé par `scripts/generate-openapi.sh`, pas par Nest)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Écrit le document OpenAPI dans un fichier JSON (`packages/contracts/openapi.json`).
 *
 * ⚠️ **Utilisé UNIQUEMENT par `scripts/generate-openapi.sh`** — jamais
 *    appelé au runtime HTTP. Le script instancie `app` (via
 *    `NestFactory.create`), appelle `buildOpenApiDocument(app)` puis
 *    cette fonction, puis `app.close()`.
 *
 * ⚠️ **Crée le dossier parent si absent** (`mkdirSync` récursif) —
 *    évite un crash si `packages/contracts/` n'existe pas encore.
 *
 * @param app  Application Nest (utilisée par `buildOpenApiDocument`)
 * @param path Chemin cible (ex. `packages/contracts/openapi.json`)
 */
export function writeOpenApiDocument(
  app: INestApplication,
  path: string,
): void {
  const document = buildOpenApiDocument(app);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(document, null, 2), 'utf-8');
  Logger.log(
    `Document OpenAPI écrit dans ${path} (${Object.keys(document.paths).length} routes, ${TAGS.length} tags)`,
    'OpenApi',
  );
}
