/**
 * Rôle : Expose une config typée aux modules via ConfigService. Regroupe
 * les valeurs sous des namespaces (database, redis, fastapi, session,
 * cors, supabase, storage, observability, http).
 *
 * Dépend de : apps/api/src/config/env.ts
 *
 * À respecter :
 *   - Injecter ConfigService au lieu de process.env direct.
 *   - Aucune valeur par défaut en dur — tout vient de env.
 *   - Les valeurs numériques du namespace `storage` sont validées par Zod.
 */

import { env } from './env';

/**
 * Configuration typée de l'application.
 * Structure en namespaces pour éviter les `process.env` dispersés et
 * permettre l'injection via `ConfigService`.
 */
export function configuration() {
  return {
    /** Namespace base de données. */
    database: {
      /** URL du pooler (runtime, rôle guc_api). */
      url: env.DATABASE_URL,
      /** URL directe (migrations, rôle postgres). Non utilisée par l'API runtime. */
      directUrl: env.DATABASE_URL_DIRECT,
    },

    /** Namespace URLs publiques côté frontend. */
    web: {
      /**
       * URL publique du frontend Next.js, **sans slash final**.
       *
       * Utilisée pour construire les liens envoyés aux utilisateurs
       * (invitations, notifications, redirections). Voir `WEB_PUBLIC_URL`
       * dans `env.ts` pour la validation et les valeurs typiques.
       *
       * Exemple d'utilisation :
       * ```typescript
       * const previewUrl = `${config.get('web.publicUrl')}/invitations/${token}`;
       * ```
       */
      publicUrl: env.WEB_PUBLIC_URL,
    },

    observe: {
      /** Clé publique d'application (comparable à un `client_id` OAuth). */
      appKey: env.OBSERVE_APP_KEY,
      /** Secret d'application (signe les payloads envoyés au collecteur). */
      appSecret: env.OBSERVE_APP_SECRET,
      /** Identifiant du service dans le dashboard Observe (`guc-api`). */
      serviceId: env.OBSERVE_SERVICE_ID,
    },

    /** Namespace session/cookies. */
    session: {
      /** Secret de signature HMAC des jetons de session (`guc_<random>_<hmac>`). */
      secret: env.SESSION_SECRET,

      /** Nom du cookie httpOnly (`guc_session` par défaut). */
      cookieName: env.SESSION_COOKIE_NAME,

      /**
       * Flag `Secure` du cookie de session (HTTPS uniquement).
       *
       * Lu par `AuthController` et transmis à `res.cookie(…, { secure })`.
       * `true` en production, `false` en dev local HTTP.
       */
      cookieSecure: env.SESSION_COOKIE_SECURE,

      /**
       * Durée de vie absolue de la session (secondes).
       *
       * Utilisée pour :
       *   - `LoginUseCase` / `MfaChallengeUseCase` → `ttlSeconds`
       *   - `SessionsService.createForUser()` → `expiresAt`
       *   - `AuthController` → `maxAge` du cookie (× 1000 en ms)
       */
      ttlSeconds: env.SESSION_TTL_SECONDS,
    },

    /** Namespace CORS. */
    cors: {
      origins: env.CORS_ORIGINS.split(',')
        .map((o) => o.trim())
        .filter(Boolean),
    },

    /** Namespace Redis (BullMQ). */
    redis: {
      url: env.REDIS_URL,
    },

    /** Namespace Supabase (client service_role). */
    supabase: {
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    },

    /** Namespace stockage des pièces justificatives. */
    storage: {
      /** TTL par défaut des URLs signées, en secondes. */
      defaultSignedUrlTtlSeconds: env.STORAGE_SIGNED_URL_DEFAULT_TTL_SECONDS,
      /** TTL maximum autorisé des URLs signées, en secondes. */
      maxSignedUrlTtlSeconds: env.STORAGE_SIGNED_URL_MAX_TTL_SECONDS,
    },

    /** Namespace services FastAPI. */
    fastapi: {
      taxEngine: env.TAX_ENGINE_URL,
      documentIntelligence: env.DOCUMENT_INTELLIGENCE_URL,
      reconciliation: env.RECONCILIATION_URL,
      pdfRenderer: env.PDF_RENDERER_URL,
      hmacSecret: env.SERVICE_HMAC_SECRET,
    },

    /** Namespace observabilité + runtime. */
    observability: {
      /** Niveau de log applicatif (`LOG_LEVEL`). */
      logLevel: env.LOG_LEVEL,
      /**
       * Environnement d'exécution.
       * Consommé par `ProblemDetailsFilter` (stack traces), les workers
       * (polling) et les intercepteurs (verbosité).
       */
      nodeEnv: env.NODE_ENV,
      /** Hachage des IP dans les audit_events (voir env.PII_HASHING). */
      piiHashing: env.PII_HASHING,
      /** Bearer token protégeant /metrics (désactivé si absent). */
      metricsToken: env.METRICS_TOKEN,
    },

    /**
     * Namespace i18n — catalogues de messages système de l'API
     * (`apps/api/messages/*.json`).
     *
     * ⚠️ Distinct de `message_templates` (DB, notifications métier) et de
     * `next-intl` (frontend). Voir `I18nService` pour la distinction.
     */
    i18n: {
      /**
       * Répertoire des catalogues (optionnel).
       * Si `undefined`, `I18nService` utilise sa chaîne de fallback
       * (`cwd/messages` puis `__dirname/../../../messages`).
       */
      messagesDir: env.API_MESSAGES_DIR,
    },

    /** Namespace HTTP. */
    http: {
      port: env.API_PORT,
      publicUrl: env.API_PUBLIC_URL,
    },
  } as const;
}

/** Type de la configuration retournée (utile pour les injections typées). */
export type AppConfiguration = ReturnType<typeof configuration>;
