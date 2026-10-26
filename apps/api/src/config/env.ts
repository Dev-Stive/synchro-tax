/**
 * Rôle : Validation Zod exhaustive des variables d'environnement de l'API.
 * Charge explicitement `.env` AVANT la validation (le flag `--env-file`
 * de `nest start` n'est pas forwardé au process Node compilé).
 *
 * Dépend de :
 *   - dotenv (`config()` — chargement du fichier .env)
 *   - zod     (validation du schéma)
 *
 * Comportement de chargement de `.env` (3 chemins essayés dans l'ordre) :
 *   1. `DOTENV_CONFIG_PATH` (override explicite, Docker/production)
 *   2. `<cwd>/.env` (typique `pnpm --filter api dev` depuis `apps/api/`)
 *   3. `<__dirname>/../../.env` (compilé : `dist/config/env.js → apps/api/.env`)
 *
 * Gestion d'erreur :
 *   - Si un chemin existe → chargé silencieusement.
 *   - Si aucun chemin n'existe → log warning MAIS continue (les variables
 *     peuvent venir de `process.env` du shell, cas Docker/Railway).
 *   - Si le parse Zod échoue → `ZodError` formatée avec tous les champs
 *     manquants/invalides (fail-fast avant que Nest n'accepte du trafic).
 *
 * À respecter :
 *   - `DATABASE_URL` doit utiliser le rôle `guc_api`, jamais `postgres`.
 *   - `SESSION_SECRET` ≥ 32 caractères aléatoires.
 *   - `SERVICE_HMAC_SECRET` partagé avec les 4 services FastAPI.
 *   - `OBSERVE_APP_SECRET` est un SECRET : ne jamais exposer côté client.
 */

import { config as loadDotenv } from 'dotenv';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

// ════════════════════════════════════════════════════════════════════════════
// CHARGEMENT DU FICHIER .env
// ════════════════════════════════════════════════════════════════════════════

/**
 * Résout et charge le fichier `.env` avant l'exécution du schéma Zod.
 *
 * Trois chemins essayés dans l'ordre (le premier existant gagne) :
 *   1. `DOTENV_CONFIG_PATH` (variable d'env explicite)
 *   2. `<cwd>/.env` (cas nominal : `pnpm dev:api` depuis `apps/api/`)
 *   3. `<__dirname>/../../.env` (cas compilé : `dist/config/env.js`)
 *
 * ⚠️ Aucun de ces chemins n'existant n'est PAS une erreur : en production
 * (Docker, Railway, Vercel), les variables viennent directement de
 * `process.env` injecté par la plateforme. On log un warning informatif
 * mais on continue.
 *
 * @returns Le chemin effectivement chargé, ou `null` si aucun trouvé
 */
function loadEnvironmentFile(): string | null {
  const candidates: string[] = [];

  // 1. Override explicite (utile en Docker : `ENV DOTENV_CONFIG_PATH=/app/.env`)
  const override = process.env.DOTENV_CONFIG_PATH;
  if (typeof override === 'string' && override.trim().length > 0) {
    candidates.push(resolve(override));
  }

  // 2. cwd/.env — cas nominal quand on lance depuis apps/api/
  candidates.push(resolve(process.cwd(), '.env'));

  // 3. __dirname/../../.env — cas compilé (dist/config/env.js)
  //    `__dirname` = apps/api/dist/config → ../../ = apps/api
  candidates.push(resolve(__dirname, '..', '..', '.env'));

  for (const path of candidates) {
    if (existsSync(path)) {
      // dotenv n'écrase jamais une variable déjà définie (bonne pratique :
      // un `DATABASE_URL` exporté dans le shell reste prioritaire).
      loadDotenv({ path });
      return path;
    }
  }

  // Aucun fichier trouvé — variables attendues depuis process.env.
  // eslint-disable-next-line no-console
  console.warn(
    '[env] Aucun fichier .env trouvé. Chemins essayés :\n' +
      candidates.map((c) => `  - ${c}`).join('\n') +
      '\nLes variables doivent être fournies par process.env (Docker/Railway/Vercel).',
  );
  return null;
}

/** Chemin effectivement chargé (utile pour les logs de démarrage). */
export const loadedEnvFile: string | null = loadEnvironmentFile();

// ════════════════════════════════════════════════════════════════════════════
// SCHÉMA ZOD
// ════════════════════════════════════════════════════════════════════════════

/**
 * Schéma de validation des variables d'environnement.
 *
 * Chaque champ est validé avec :
 *   - `.string().url()` pour les URLs (URL parsing strict)
 *   - `.refine()` pour les règles métier (protocole, rôle DB)
 *   - `.coerce` pour les conversions string → number/boolean
 *   - `.default()` pour les valeurs par défaut non critiques
 */
const EnvSchema = z
  .object({
    // ── Base de données ────────────────────────────────────────────────────
    /**
     * URL du pooler Supabase (port 6543, transaction mode).
     * DOIT utiliser le rôle applicatif `guc_api`, JAMAIS `postgres`.
     * Le rôle `postgres` est réservé à `DATABASE_URL_DIRECT` (migrations).
     */
    DATABASE_URL: z
      .url({ message: 'DATABASE_URL doit être une URL valide' })
      .refine(
        (url) =>
          url.startsWith('postgresql://') || url.startsWith('postgres://'),
        { message: 'DATABASE_URL doit utiliser le protocole postgresql://' },
      )
      .refine((url) => !/postgres:\/\/postgres:/.test(url), {
        message:
          'DATABASE_URL doit utiliser le rôle guc_api, pas postgres. ' +
          'Le rôle postgres est réservé à DATABASE_URL_DIRECT (migrations).',
      }),

    /**
     * URL de connexion directe (port 5432) pour les migrations et `psql`.
     * Utilise le rôle owner `postgres`. Non exposée à l'application runtime.
     */
    DATABASE_URL_DIRECT: z
      .url({ message: 'DATABASE_URL_DIRECT doit être une URL valide' })
      .refine(
        (url) =>
          url.startsWith('postgresql://') || url.startsWith('postgres://'),
        {
          message:
            'DATABASE_URL_DIRECT doit utiliser le protocole postgresql://',
        },
      ),

    /**
     * URL publique du **frontend web** (Next.js), sans slash final.
     *
     * Utilisée pour construire les liens envoyés aux utilisateurs :
     *   - `InviteMemberUseCase` → `previewUrl = <webPublicUrl>/invitations/<token>`
     *   - notifications (email, SMS) — futur
     *   - redirections OAuth — futur
     *
     * Valeurs typiques :
     *   - Développement local : `http://localhost:3000`
     *   - Staging          : `https://staging.guc.cm`
     *   - Production       : `https://guc.cm`
     *
     * ⚠️ **Pas de slash final** — sinon les URLs construites deviennent
     *    `https://guc.cm//invitations/<token>` (double slash → 404 côté
     *    Next.js).
     */
    WEB_PUBLIC_URL: z
      .url()
      .refine((v) => !v.endsWith('/'), {
        message: 'WEB_PUBLIC_URL ne doit pas se terminer par un slash',
      })
      .default('http://localhost:3000'),

    // ── Supabase ───────────────────────────────────────────────────────────
    /** URL du projet Supabase (ex. `https://xxx.supabase.co`). */
    SUPABASE_URL: z
      .string()
      .url({ message: 'SUPABASE_URL doit être une URL valide' })
      .refine((url) => url.startsWith('https://'), {
        message: 'SUPABASE_URL doit utiliser HTTPS',
      }),

    /**
     * Clé service_role Supabase (bypass RLS).
     * ⚠️ Secret serveur — ne JAMAIS exposer côté client.
     * Utilisée uniquement pour Storage, pas pour l'authentification.
     */
    SUPABASE_SERVICE_ROLE_KEY: z
      .string()
      .min(1, { message: 'SUPABASE_SERVICE_ROLE_KEY est requis' }),

    // ── Storage (bucket privé guc-documents) ──────────────────────────────
    /**
     * TTL par défaut des URLs signées (secondes).
     * Défaut 300 s (5 min) — assez court pour un document fiscal.
     */
    STORAGE_SIGNED_URL_DEFAULT_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .max(600)
      .default(300),

    /**
     * TTL maximum autorisé des URLs signées (secondes).
     * Défaut 600 s (10 min) — politique GUC de sécurité.
     */
    STORAGE_SIGNED_URL_MAX_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .max(600)
      .default(600),

    // ── Serveur HTTP ───────────────────────────────────────────────────────
    /** Port d'écoute de l'API (défaut : 3001). */
    API_PORT: z.coerce
      .number()
      .int({ message: 'API_PORT doit être un entier' })
      .positive({ message: 'API_PORT doit être positif' })
      .default(3001),

    /** URL publique de l'API (liens absolus, OpenAPI, etc.). */
    API_PUBLIC_URL: z.url({
      message: 'API_PUBLIC_URL doit être une URL valide',
    }),

    // ── Session ────────────────────────────────────────────────────────────
    /**
     * Secret de signature des sessions.
     * ≥ 32 caractères aléatoires (`openssl rand -base64 48`).
     */
    SESSION_SECRET: z
      .string()
      .min(32, { message: 'SESSION_SECRET doit faire au moins 32 caractères' }),

    /** Nom du cookie de session (défaut : `guc_session`). */
    SESSION_COOKIE_NAME: z.string().min(1).default('guc_session'),

    /**
     * Flag `Secure` du cookie de session (HTTPS uniquement).
     *
     * - `true`  → obligatoire en production : le navigateur ne renvoie
     *             le cookie qu'en HTTPS (protection contre interception).
     * - `false` → développement local en HTTP (`localhost:3000`).
     *
     * Défaut : `true`. En dev, mettre `SESSION_COOKIE_SECURE=false` dans
     * `apps/api/.env` sinon le navigateur ne pose JAMAIS le cookie en
     * HTTP (comportement standard des navigateurs modernes).
     *
     * ⚠️ Ne JAMAIS mettre `false` en production — un cookie de session
     * sans `Secure` peut fuiter via une requête HTTP interceptée (MITM).
     */
    SESSION_COOKIE_SECURE: z
      .union([z.boolean(), z.enum(['true', 'false'])])
      .transform((v) => v === true || v === 'true')
      .default(true),

    /**
     * Durée de vie absolue d'une session (secondes).
     *
     * Contrôle deux choses :
     *   1. Le `expires_at` de `user_sessions` créé par
     *      `SessionsService.createForUser()`.
     *   2. Le `Max-Age` du cookie `Set-Cookie` posé par
     *      `AuthController.loginEndpoint` / `mfaChallengeEndpoint`.
     *
     * Valeurs recommandées :
     * - `86400`  (24 h)  — défaut SaaS B2B, équilibre UX / sécurité
     * - `604800` (7 j)   — « remember me » (déconseillé sans rotation)
     * - `3600`   (1 h)   — haute sécurité (MFA obligatoire, données
     *                      fiscales sensibles)
     *
     * Défaut : `86400` (24 h). Plage autorisée : 60 s – 30 jours.
     */
    SESSION_TTL_SECONDS: z.coerce
      .number()
      .int({ message: 'SESSION_TTL_SECONDS doit être un entier' })
      .positive({ message: 'SESSION_TTL_SECONDS doit être positif' })
      .min(60, { message: 'SESSION_TTL_SECONDS ≥ 60 (1 min)' })
      .max(2_592_000, { message: 'SESSION_TTL_SECONDS ≤ 2 592 000 (30 jours)' })
      .default(86_400),

    // ── CORS ───────────────────────────────────────────────────────────────
    /**
     * Origines autorisées, séparées par des virgules.
     * Ex. : `http://localhost:3000,https://app.guc.cm`
     */
    CORS_ORIGINS: z.string().min(1, { message: 'CORS_ORIGINS est requis' }),

    // ── Redis ──────────────────────────────────────────────────────────────
    /** URL Redis pour BullMQ (ex. `redis://localhost:6379`). */
    REDIS_URL: z
      .string()
      .url({ message: 'REDIS_URL doit être une URL valide' })
      .refine(
        (url) => url.startsWith('redis://') || url.startsWith('rediss://'),
        {
          message: 'REDIS_URL doit utiliser le protocole redis:// ou rediss://',
        },
      ),

    // ── Services FastAPI ───────────────────────────────────────────────────
    /** URL du service `tax-engine` (port 8001 par défaut). */
    TAX_ENGINE_URL: z
      .string()
      .url()
      .refine(
        (url) => url.startsWith('http://') || url.startsWith('https://'),
        {
          message: 'TAX_ENGINE_URL doit utiliser HTTP(S)',
        },
      ),

    /** URL du service `document-intelligence` (port 8002 par défaut). */
    DOCUMENT_INTELLIGENCE_URL: z
      .string()
      .url()
      .refine(
        (url) => url.startsWith('http://') || url.startsWith('https://'),
        {
          message: 'DOCUMENT_INTELLIGENCE_URL doit utiliser HTTP(S)',
        },
      ),

    /** URL du service `reconciliation` (port 8003 par défaut). */
    RECONCILIATION_URL: z
      .string()
      .url()
      .refine(
        (url) => url.startsWith('http://') || url.startsWith('https://'),
        {
          message: 'RECONCILIATION_URL doit utiliser HTTP(S)',
        },
      ),

    /** URL du service `pdf-renderer` (port 8004 par défaut). */
    PDF_RENDERER_URL: z
      .string()
      .url()
      .refine(
        (url) => url.startsWith('http://') || url.startsWith('https://'),
        {
          message: 'PDF_RENDERER_URL doit utiliser HTTP(S)',
        },
      ),

    // ── Sécurité inter-services ────────────────────────────────────────────
    /**
     * Secret HMAC partagé avec les 4 services FastAPI.
     * ≥ 32 caractères. Signe les requêtes inter-services.
     */
    SERVICE_HMAC_SECRET: z.string().min(32, {
      message: 'SERVICE_HMAC_SECRET doit faire au moins 32 caractères',
    }),

    // ── Observabilité (@nestjs/observe) ────────────────────────────────────
    /**
     * Clé publique d'application pour `@nestjs/observe`.
     * Identifie l'application dans le tableau de bord d'observabilité.
     * Non secrète (comparable à un `client_id` OAuth).
     */
    OBSERVE_APP_KEY: z
      .string()
      .min(1, { message: 'OBSERVE_APP_KEY est requis' }),

    /**
     * Secret d'application pour `@nestjs/observe`.
     * ⚠️ **SECRET** — ne JAMAIS exposer côté client, ne JAMAIS committer
     * dans un dépôt public. Signe les payloads envoyés au collecteur.
     */
    OBSERVE_APP_SECRET: z
      .string()
      .min(1, { message: 'OBSERVE_APP_SECRET est requis' }),

    /**
     * Identifiant du service dans le dashboard `@nestjs/observe`.
     * OBLIGATOIRE — c'est le nom sous lequel l'application apparaît
     * dans l'interface Observe (`serviceId` requis par `forRoot()`).
     *
     * Convention GUC : `guc-api` (backend), `guc-web` (frontend),
     * `guc-worker` (workers BullMQ).
     */
    OBSERVE_SERVICE_ID: z
      .string()
      .min(1, { message: 'OBSERVE_SERVICE_ID est requis' }),

    // ── Runtime ────────────────────────────────────────────────────────────
    /**
     * Environnement d'exécution.
     * Contrôle : verbosité des erreurs (stack traces), logs JSON vs pretty,
     * activation d'OpenAPI, HSTS.
     *
     * Valeurs : `development` | `test` | `production`.
     */
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),

    // ── i18n (catalogues backend) ─────────────────────────────────────────
    /**
     * Répertoire des catalogues i18n de l'API (`fr.json`, `en.json`, …).
     * Si absent, `I18nService` utilise `cwd/messages` puis
     * `__dirname/../../../messages`.
     */
    API_MESSAGES_DIR: z.string().min(1).optional(),

    // ── Audit ──────────────────────────────────────────────────────────────
    /**
     * Hachage des IP dans `audit_events`.
     * `false` : IP brute (utile pour la sécurité opérationnelle).
     * `true`  : IP non stockée, hash SHA-256 + sel dans `metadata.ip_hash`.
     */
    PII_HASHING: z.coerce.boolean().default(false),

    // ── Métriques ──────────────────────────────────────────────────────────
    /**
     * Bearer token protégeant `/metrics` en production.
     * Absent = endpoint désactivé (403).
     * ≥ 32 caractères (`openssl rand -base64 48`).
     */
    METRICS_TOKEN: z.string().min(32).optional(),

    // ── Logs ───────────────────────────────────────────────────────────────
    /** Niveau de log (`debug`, `info`, `warn`, `error`). Défaut : `info`. */
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  })
  // Cohérence inter-champs : default ≤ max.
  .refine(
    (e) =>
      e.STORAGE_SIGNED_URL_DEFAULT_TTL_SECONDS <=
      e.STORAGE_SIGNED_URL_MAX_TTL_SECONDS,
    {
      message:
        'STORAGE_SIGNED_URL_DEFAULT_TTL_SECONDS doit être ≤ STORAGE_SIGNED_URL_MAX_TTL_SECONDS',
      path: ['STORAGE_SIGNED_URL_DEFAULT_TTL_SECONDS'],
    },
  );

/**
 * Type inféré du schéma — utilisé partout dans l'API.
 *
 * Tous les consommateurs (`configuration.ts`, `pool.ts`, `main.ts`, …)
 * doivent importer `Env` depuis ce fichier, jamais redéfinir les types.
 */
export type Env = z.infer<typeof EnvSchema>;

/**
 * Variables d'environnement validées.
 *
 * ⚠️ L'import de ce module déclenche :
 *   1. Le chargement de `.env` (via `loadEnvironmentFile()`)
 *   2. La validation Zod (fail-fast)
 *
 * Une valeur absente ou invalide fait échouer le démarrage **immédiatement**,
 * avant que Nest n'accepte du trafic. Le message d'erreur liste TOUS les
 * champs invalides en une seule fois (pas un par un).
 *
 * @throws {ZodError} si une variable est absente ou invalide.
 */
export const env: Env = EnvSchema.parse(process.env);
