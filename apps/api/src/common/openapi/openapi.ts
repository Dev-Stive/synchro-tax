/**
 * Rôle : Construit le document OpenAPI 3.1 à partir des décorateurs Nest
 * (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, DTO Zod via `@nestjs/swagger`),
 * et expose deux helpers :
 *   - `buildOpenApiDocument(app)` : pour la doc live `/docs` en dev.
 *   - `writeOpenApiDocument(app, path)` : pour l'export statique vers
 *     `packages/contracts/openapi.json` (consommé par `openapi-typescript`).
 *
 * ⚠️ **Un tag = un contrôleur** (granularité fine), pas une feature
 *    entière. Cette granularité reflète le découpage réel des
 *    contrôleurs (`OrganizationsController`, `AccessGrantsController`,
 *    `FiscalYearsController`, etc.) — chaque tag correspond à une
 *    section Swagger qui a du sens pour un développeur frontend qui
 *    implémente un écran.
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
 *      2. Auth self-service (login, register, me/*, ussd)
 *      3. Admin plateforme (platform/*)
 *      4. Organisations (org-scoped)
 *      5. Comptabilité
 *      6. Marketplace (public)
 *      7. Paiements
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
 * Chaque description apparaît comme sous-titre dans la section repliable
 * Swagger UI. Elle est rédigée pour un développeur qui découvre l'endpoint
 * sans contexte — décrit le périmètre, les guards actifs, les particularités
 * métier notables.
 *
 * ⚠️ **Ne pas renommer** un tag sans mettre à jour **tous** les contrôleurs
 *    qui l'utilisent — sinon le tag devient orphelin (masqué) et les
 *    endpoints apparaissent sans description.
 */
const TAGS: Array<{ name: string; description: string }> = [
  // ── Système ────────────────────────────────────────────────────────
  {
    name: 'system',
    description:
      'Sondes de santé (`/health/live`, `/health/ready`), métriques ' +
      'Prometheus (`/metrics`), et métadonnées de la plateforme. ' +
      'Endpoints publics (bypass des guards via `@Public()`) — exposés ' +
      'pour les orchestrateurs Kubernetes (liveness/readiness) et ' +
      'Prometheus.',
  },

  // ── Référentiels (foundational, certains publics) ─────────────────
  {
    name: 'reference/countries',
    description:
      'Référentiel des pays (ISO 3166-1 alpha-2) — 6 pays CEMAC seedés ' +
      'par migration (`001_reference_data.sql`). Lecture seule. ' +
      '`GET /enabled` est `@Public()` (utilisé par le formulaire ' +
      'd’inscription AVANT session) ; les autres routes sont ' +
      'SessionGuard-only. Filtres : `isCemac`, `isOhada`, `isEnabled`, ' +
      '`q` (recherche ILIKE).',
  },
  {
    name: 'reference/currencies',
    description:
      'Référentiel des devises (ISO 4217) — seule `XAF` est chargée au ' +
      'lancement (D-019 : FCFA uniquement en V1). Lecture seule. ' +
      '`GET /enabled` est `@Public()` (choix de devise au register) ; ' +
      'les autres routes sont SessionGuard-only. `minor_unit` (0–4) ' +
      'pilote l’arrondi après conversion.',
  },
  {
    name: 'reference/locales',
    description:
      'Langues d’interface disponibles (ISO 639) — `fr`, `en`, `es`, ' +
      '`pt`, `ar` seedés. **Toutes les routes sont `@Public()`** — les ' +
      'pages de login et d’inscription doivent lister les langues avant ' +
      'que l’utilisateur n’ait une session. `is_rtl = TRUE` pour l’arabe ' +
      '(direction d’écriture droite-à-gauche).',
  },
  {
    name: 'reference/tax-authorities',
    description:
      'Administrations fiscales par pays (DGI et équivalents) — 6 ' +
      'administrations CEMAC seedées par migration. Lecture seule, ' +
      'SessionGuard-only (utilisé post-login pour le rattachement fiscal ' +
      'd’une organisation). Filtres : `countryCode`, `kind` ' +
      '(`tax`, `customs`, `social_security`, `treasury`, `other`).',
  },
  {
    name: 'reference/tax-centres',
    description:
      'Centres de rattachement d’une administration fiscale (centre des ' +
      'grandes entreprises, centre des impôts, etc.). **Vide au ' +
      'lancement** (D-007) — à alimenter avec le validateur fiscal. ' +
      'Lecture seule, SessionGuard-only. Filtres : `authorityId`, ' +
      '`isActive`. Un centre n’existe jamais sans administration parente ' +
      '(FK `tax_authorities.id`).',
  },
  {
    name: 'reference/identifier-schemes',
    description:
      'Types d’identifiants officiels par pays (NIU, RCCM, etc.) — 6 ' +
      'schémas CEMAC seedés. Lecture seule, SessionGuard-only. ' +
      '`format_regex` n’est exposé que si `formatConfirmed = TRUE` ' +
      '(CHECK DB `identifier_schemes_regex_needs_confirmation`) — tant ' +
      'que le format n’est pas confirmé par une source officielle, ' +
      'aucune validation de format n’est appliquée côté serveur. ' +
      'Filtres : `countryCode`, `kind`, `isEnabled`.',
  },
  {
    name: 'reference/exchange-rates',
    description:
      'Taux de change historisés (**append-only**, trigger ' +
      '`exchange_rates_append_only` refuse UPDATE/DELETE) + endpoint de ' +
      'conversion `POST /convert` (pure lecture : SELECT du taux le plus ' +
      'récent ≤ date + multiplication, aucune écriture). La parité fixe ' +
      'EUR → XAF (`655.957`) est seedée. SessionGuard-only. Le sync ' +
      'automatique (BEAC, providers) est déclenché par un worker ' +
      '(`apps/api/src/workers/sync-exchange-rates.ts`, Vague 7) — **pas ' +
      'd’endpoint HTTP de sync** dans ce contrôleur (voir ' +
      '`platform-reference.controller.ts` Vague 5bis si besoin admin).',
  },

  // ── Auth self-service ──────────────────────────────────────────────
  {
    name: 'auth',
    description:
      'Authentification principale — login (générique ou contextualisé ' +
      'par slug d’organisation), register (idem), logout, vérification ' +
      'de contact (email/téléphone), reset de mot de passe, challenge ' +
      'MFA. Pose le cookie httpOnly `guc_session` après succès. Les ' +
      'endpoints `/:slug` permettent un login/register personnalisé ' +
      'depuis le landing d’une organisation (`<slug>.guc.cm`).',
  },
  {
    name: 'me',
    description:
      'Profil self-service du compte authentifié — lecture et mise à ' +
      'jour du profil (`/v1/me`), gestion des sessions actives ' +
      '(`/v1/me/sessions`). Toutes les routes exigent `SessionGuard` ' +
      'mais ne sont PAS org-scoped (pas de `:organizationId` dans le ' +
      'path) — `OrganizationGuard` et `PermissionsGuard` sont no-op.',
  },
  {
    name: 'me/consents',
    description:
      'Consentements RGPD du compte authentifié — acceptation des CGU ' +
      'et du traitement des données personnelles, avec version de ' +
      'document. Table append-only (audit trail — pas de révocation ' +
      'possible, seule une nouvelle acceptation d’une version ' +
      'ultérieure peut être enregistrée).',
  },
  {
    name: 'me/devices',
    description:
      'Appareils enregistrés du compte authentifié — listing, ' +
      'enregistrement (référence push token, jamais le token en clair), ' +
      'révocation ciblée ou globale, heartbeat. Sert à la révocation ' +
      'ciblée des sessions et aux notifications push multi-appareils.',
  },
  {
    name: 'me/mfa/factors',
    description:
      'Facteurs MFA (TOTP) du compte authentifié — enrôlement ' +
      '(génération de secret + QR code `otpauth://`), confirmation ' +
      '(vérification d’un premier code), révocation. Un seul facteur ' +
      'TOTP actif par compte (index partiel `mfa_factors_one_totp_key`). ' +
      'Les codes de secours sont gérés séparément.',
  },
  {
    name: 'me/mfa/recovery-codes',
    description:
      'Codes de secours à usage unique pour la MFA — génération (les ' +
      'codes en clair sont retournés UNE SEULE FOIS, puis hachés en ' +
      'base), listing des métadonnées (nombre restant, jamais les ' +
      'codes eux-mêmes). Régénération = les anciens codes deviennent ' +
      'invalides.',
  },
  {
    name: 'me/organizations',
    description:
      'Vue « mes organisations » — liste agrégée des organisations ' +
      'accessibles au compte : staff (backoffice) + client + fournisseur ' +
      '(portail). Un compte peut apparaître DEUX FOIS pour la même ' +
      'organisation (staff ET client) — utiliser `(id, kind)` comme clé ' +
      'de liste. Pas de pagination (un compte humain a rarement plus ' +
      'de 50 orgs).',
  },
  {
    name: 'ussd',
    description:
      'Sessions USSD (canal mobile sans internet) — webhook opérateur, ' +
      'gestion du dialogue multi-étapes (context JSONB), expiration. ' +
      'Le numéro de l’abonné est stocké sous forme d’empreinte, jamais ' +
      'en clair. La session USSD peut être liée à un compte ' +
      '(`user_id`) ou rester anonyme.',
  },

  // ── Admin plateforme ───────────────────────────────────────────────
  {
    name: 'platform/users',
    description:
      'Administration plateforme des comptes utilisateurs — listing ' +
      'paginé, détail, mise à jour, changement de statut, anonymisation ' +
      'RGPD. Protégé par `PlatformRoleGuard` (local, `@UseGuards`) : un ' +
      'rôle plateforme actif (`platform_admin`, `support_agent`, etc.) ' +
      'est requis. Aucun droit métier n’en découle — accès aux outils ' +
      'plateforme uniquement.',
  },
  {
    name: 'platform/organizations',
    description:
      'Administration plateforme des organisations — listing GLOBAL ' +
      'avec filtres (kind, statut de vérification, code pays, recherche ' +
      'ILIKE) et pagination keyset. Protégé par `PlatformRoleGuard`. ' +
      'Un admin plateforme voit TOUTES les organisations de la ' +
      'plateforme, quel que soit son appartenance personnelle.',
  },

  // ── Access-control (permissions, rôles, admin plateforme) ─────────
  {
    name: 'access/permissions',
    description:
      'Catalogue des permissions atomiques — source de vérité du ' +
      'système d’autorisation (`v_user_effective_permissions`). ' +
      'Lecture `SessionGuard-only` (tout client authentifié peut lister ' +
      'pour construire l’UI de gestion des rôles). Écriture ' +
      '`PlatformRoleGuard` — ajout de nouvelles permissions piloté par ' +
      'l’ajout de features (rare). Code format `^[a-z_]+\\.[a-z_]+$` ' +
      '(ex. `organization.read`, `members.manage`). Ne jamais modifier ' +
      'un code existant (casserait les rôles assignés) — créer un ' +
      'nouveau code et déprécier l’ancien.',
  },
  {
    name: 'access/roles',
    description:
      'Rôles d’organisation ou de plateforme. Deux types : système ' +
      '(`is_system = TRUE`, `organization_id = NULL`, seedés par ' +
      'migration — immuables) et custom (org-scoped, créés/modifiés ' +
      'par les admins de l’organisation avec `members.manage`). ' +
      'Lecture `SessionGuard-only` (tout authentifié peut lister pour ' +
      'construire l’UI d’attribution). Écriture des custom via ' +
      '`PermissionsGuard` (`members.manage`), écriture des rôles ' +
      'système via `PlatformRoleGuard`. Un rôle système ne peut être ' +
      'ni modifié ni supprimé (409).',
  },
  {
    name: 'access/role-permissions',
    description:
      'Association rôle ↔ permission — lecture seule en HTTP. Pas de ' +
      '`POST`/`DELETE` unitaire : la modification passe exclusivement ' +
      'par `PUT /v1/access/roles/:id/permissions` (bulk transactionnel ' +
      'DELETE + INSERT). Ce tag documente l’endpoint de lecture ' +
      '`GET /v1/access/roles/:roleId/permissions` et le schéma de ' +
      'réponse partagé avec `access/roles`.',
  },
  {
    name: 'access/platform-roles',
    description:
      'Attribution de rôles plateforme (`platform_role_assignments`) — ' +
      'qui peut accéder aux outils admin plateforme ' +
      '(`platform/users`, `platform/organizations`, ' +
      '`PlatformRoleGuard`). Motif obligatoire (≥ 5 chars, journalisé ' +
      'dans `audit_events`). Unicité `(user_id, role_id)` active via ' +
      'index partiel `platform_role_assignments_active_key` — une ' +
      'seconde assignation → 409 (révoquer l’ancienne d’abord). ' +
      '`DELETE` = révocation sémantique (`@HttpCode(200)`, retourne la ' +
      'row avec `revokedAt` renseigné — pas de hard delete, append-only ' +
      'pour l’audit). Sensible : `PlatformRoleGuard`-only en lecture ' +
      'ET écriture. Aucun droit métier n’en découle — uniquement les ' +
      'outils plateforme.',
  },

  // ── Organisations (org-scoped) ────────────────────────────────────
  {
    name: 'organizations',
    description:
      'Administration d’une organisation (profil fiscal, branding, ' +
      'publication marketplace). Org-scoped — `OrganizationGuard` valide ' +
      'l’appartenance active, `PermissionsGuard` vérifie les permissions ' +
      '(`organization.read`, `organization.update`). Note : ' +
      '`POST /v1/organizations` (création) ne requiert AUCUNE permission ' +
      '— tout utilisateur authentifié peut créer sa propre organisation ' +
      'et en devenir propriétaire.',
  },
  {
    name: 'organization/identifiers',
    description:
      'Identifiants officiels d’une organisation (NIU, RCCM, etc.) — ' +
      'CRUD avec vérification (résultat + source). Un seul identifiant ' +
      'actif par schéma et par organisation (contrainte DB). Un seul ' +
      'marqué `is_primary`. L’endpoint `verify` met à jour le résultat ' +
      'et écrit une ligne d’audit dans `organization_verifications` ' +
      '(via `VerifyIdentifierUseCase`).',
  },
  {
    name: 'organization/verifications',
    description:
      'Historique **append-only** des vérifications d’identité, NIU et ' +
      'activité. Aucun PATCH/DELETE — une correction = une nouvelle ' +
      'ligne (trigger `organization_verifications_append_only`). ' +
      '`checkedBy` est déduit de `source` (manual_review → user ' +
      'authentifié, integration → null). L’endpoint ' +
      '`GET /latest/:checkType` alimente les widgets de statut du ' +
      'tableau de bord.',
  },
  {
    name: 'organization/memberships',
    description:
      'Appartenance staff d’un utilisateur à une organisation — liste ' +
      'paginée, bascule `active ↔ suspended`, révocation terminale. ' +
      '**Pas de POST** : la création passe EXCLUSIVEMENT par ' +
      '`AcceptInvitationUseCase` (consentement RGPD + jeton vérifié). ' +
      'Le dernier `org_owner` ne peut pas être révoqué (trigger DB ' +
      '`organization_memberships_keep_owner` → SQLSTATE 23514 → 409).',
  },
  {
    name: 'access/grants',
    description:
      'Attribution de rôles supplémentaires à un membre — avec ' +
      'périmètre de période comptable (`periodFrom`/`periodTo`) et durée ' +
      'de validité (`validUntil`). Le rôle doit être org-scoped (custom ' +
      'de cette org OU système) — un rôle plateforme est refusé. ' +
      'Idempotence stricte (index unique partiel `access_grants_active_key`) ' +
      '— un doublon actif identique → 409. La révocation passe par ' +
      '`RevokeAccessUseCase` (audit trail `audit_events.metadata`).',
  },
  {
    name: 'invitations',
    description:
      'Invitations admin à rejoindre une organisation (staff / client / ' +
      'fournisseur). Le jeton HMAC-SHA256 est retourné EN CLAIR une ' +
      'seule fois à la création (`CreateInvitationResponse.token` + ' +
      '`previewUrl`) — après ce retour, aucune API ne permet de le ' +
      'récupérer. Anti-doublon : une seule invitation `pending` par ' +
      'contact. Champs immuables après création (`kind`, contacts, ' +
      '`roleId`) — pour changer, révoquer + recréer.',
  },
  {
    name: 'invitations-public',
    description:
      'Endpoints publics d’invitation — accessibles AVANT authentification ' +
      '(preview) ou depuis un compte authentifié (accept). ' +
      '`GET /:token/preview` est `@Public()` (anonyme, bypass des 3 ' +
      'guards). `POST /:token/accept` exige `SessionGuard` ET que ' +
      'l’email/téléphone du compte corresponde à celui de l’invitation ' +
      '(anti-fuite, 403 sinon). Consommation atomique du jeton via ' +
      '`markAccepted` (bypass RLS, `WHERE accepted_at IS NULL`).',
  },
  {
    name: 'fiscal-years',
    description:
      'Exercices fiscaux d’une organisation — ouverture (POST) et ' +
      'clôture (POST /:id/close). Période `[from, to)` (fin exclusive, ' +
      'sémantique `daterange` PostgreSQL). Pas de PATCH — immuable ' +
      'après création (une correction passe par une écriture comptable ' +
      'tracée, pas par une modification de la ligne fiscale). ' +
      'Chevauchement refusé (contrainte EXCLUDE gist ' +
      '`fiscal_years_no_overlap`).',
  },

  // ── Comptabilité ──────────────────────────────────────────────────
  {
    name: 'accounting/categories',
    description:
      'Catégories de recettes et de dépenses propres à une organisation ' +
      '— CRUD. Une catégorie est soit `income`, soit `expense`. ' +
      'Référencée par les écritures comptables (`accounting_entries.category_id`). ' +
      'Pas de catégories globales (les catégories sont toujours ' +
      'org-scoped).',
  },
  {
    name: 'accounting-entries',
    description:
      'Écritures comptables de trésorerie (UC-03) — recettes et ' +
      'dépenses. Une écriture sortie du brouillon est **immuable** : ' +
      'toute modification passe par une écriture de correction tracée ' +
      '(`corrects_entry_id` + `correction_reason`). Les transitions de ' +
      'statut sont contrôlées par `state_transitions` (trigger DB). ' +
      'Les écritures validées alimentent les déclarations fiscales.',
  },
  {
    name: 'accounting-periods',
    description:
      'Périodes comptables d’une organisation — ouvertes ou clôturées, ' +
      'sans chevauchement (contrainte EXCLUDE gist). Une période ' +
      'clôturée refuse toute nouvelle validation sans correction ' +
      'tracée. La clôture est terminale. La clôture d’un exercice ' +
      'fiscal clôt implicitement toutes ses périodes comptables.',
  },
  {
    name: 'business-parties',
    description:
      'Clients et fournisseurs d’une organisation — une seule table ' +
      'avec deux flags `is_customer` / `is_supplier`. Un tiers peut être ' +
      'lié à un compte utilisateur (`user_id` nullable) : dans ce cas ' +
      'le compte voit ses propres factures/paiements via RLS, mais n’a ' +
      'AUCUN droit sur l’organisation (pas de `organization_membership` ' +
      'créé automatiquement).',
  },
  {
    name: 'catalog-items',
    description:
      'Catalogue produits et services d’une organisation — CRUD. ' +
      'Référencé par les lignes de facture. Chaque article a un prix ' +
      'unitaire (NUMERIC(18,4)), une devise ISO 4217, une unité de ' +
      'vente et optionnellement un taux de taxe par défaut. SKU unique ' +
      'par organisation (index partiel si fourni).',
  },
  {
    name: 'document-sequences',
    description:
      'Compteurs de numérotation documentaire (factures, écritures, ' +
      'déclarations) — un compteur par (organisation, clé, année). ' +
      'Incrément atomique via `next_sequence_value` (pas de trou même ' +
      'en cas d’échec de la transaction appelante). Endpoint GET ' +
      'uniquement — l’incrément est fait côté service.',
  },

  // ── Marketplace (public) ──────────────────────────────────────────
  {
    name: 'marketplace',
    description:
      'Marketplace publique — listing des organisations publiées, ' +
      'résolution par slug (`<slug>.guc.cm`), aperçu branding. ' +
      'Endpoints `@Public()` — aucune session requise. Utilisé par le ' +
      'proxy Next.js pour les sous-domaines d’organisation et par les ' +
      'pages de login personnalisées (`/<slug>/login`).',
  },

  // ── Paiements ─────────────────────────────────────────────────────
  {
    name: 'payment-providers',
    description:
      'Prestataires de paiement — listing des providers actifs, ' +
      'configuration (sandbox / production), capacités activées. Un ' +
      'provider réel exige une connexion d’intégration confirmée ; le ' +
      'provider sandbox est signalé (reçus marqués `is_sandbox = TRUE`). ' +
      'Protégé par `PlatformRoleGuard` (gestion plateforme).',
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

  // Déclare les 27 tags dans l'ordre (détermine l'ordre d'affichage UI).
  for (const tag of TAGS) {
    builder.addTag(tag.name, tag.description);
  }

  const documentConfig = builder.build();
  const document = SwaggerModule.createDocument(app, documentConfig);

  return document;
}

// ══════════════════════════════════════════════════════════════════════════════
// WRITE (export statique — appelé par `scripts/generate-openapi.sh`)
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Écrit le document OpenAPI sur disque au format JSON (indenté 2 espaces).
 *
 * Utilisé par `scripts/generate-openapi.sh` (hors du process Nest) pour
 * produire `packages/contracts/openapi.json`, consommé par
 * `openapi-typescript` (génération du SDK client).
 *
 * ⚠️ **Ne JAMAIS appeler au runtime HTTP** — c'est un script build-time.
 *    Le fichier écrit est commité dans le repo pour traçabilité.
 *
 * @param app  Application Nest initialisée
 * @param path Chemin absolu ou relatif du fichier de sortie
 */
export function writeOpenApiDocument(
  app: INestApplication,
  path: string,
): void {
  const logger = new Logger('OpenAPI');
  const document = buildOpenApiDocument(app);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(document, null, 2), 'utf-8');
  logger.log(`Document OpenAPI exporté vers ${path}`);
}
