/**
 * Rôle : Orchestre l'exécution d'une **route d'intégration** : vérifie la
 * souscription de l'organisation au provider, essaie les connexions par
 * ordre de priorité, applique le circuit breaker, journalise chaque
 * tentative dans `integration_exchanges`, met à jour `integration_health`,
 * et retombe sur un fallback (manuel ou queue) si aucun adaptateur ne
 * réussit.
 * Rôle : Orchestre l'exécution d'une **route d'intégration** : vérifie la
 * souscription de l'organisation au provider, essaie les connexions par
 * ordre de priorité, applique le circuit breaker, journalise chaque
 * tentative dans `integration_exchanges`, met à jour `integration_health`,
 * et retombe sur un fallback (manuel ou queue) si aucun adaptateur ne
 * réussit.
 *
 * ⚠️ **DEUX MODES D'EXÉCUTION** :
 *
 *    1. **User mode** (défaut, `skipSubscriptionCheck: false` ou absent)
 *       — un utilisateur authentifié (ou une feature métier) demande une
 *       capacité. Le contexte :
 *         - `organizationId` = l'org active du user (`ctx.organizationId`)
 *         - `capability` = ex. `payment.collect`, `tax.declaration.submit`
 *       Le gate payant s'applique : sans souscription active couvrant la
 *       capacité → `outcome='failed'` (`reason='no_subscription'` ou
 *       `'capability_not_covered'`).
 *
 *    2. **System mode** (`skipSubscriptionCheck: true`)
 *       — un JOB SYSTÈME plateforme (cron, admin batch) demande une
 *       capacité qui alimente la base de façon GLOBALE. Le contexte :
 *         - `organizationId` = nil UUID (`00000000-0000-0000-0000-000000000000`)
 *         - `capability` = ex. `fx.rates.fetch` (sync FX 6h UTC)
 *       AUCUN gate de souscription — les routes plateforme
 *       (`organization_id IS NULL`) sont toutes éligibles. Le check
 *       `access_confirmed` (contrat provider) et le circuit breaker
 *       RESTENT actifs (on ne peut PAS appeler une API sans contrat).
 *
 *    ⚠️ **`skipSubscriptionCheck: true` est INTERNAL-ONLY** — jamais
 *    depuis un contrôleur HTTP (le guard d'auth ne peut pas valider
 *    un "système"). Un user authentifié qui forcerait ce flag côté
 *    requête contournerait le paywall. C'est au code serveur (worker,
 *    job) de le passer en dur.
 *
 * ⚠️ **Modèle add-ons (0023) — règles d'or** :
 *    - **Une organisation n'exécute rien sans souscription active** à un
 *      provider (`integration_subscriptions.status = 'active'`, non
 *      expirée) dont le plan (`integration_plans`) inclut la capacité
 *      demandée dans `included_capabilities`.
 *    - **Aucune organisation ne crée de connexion** : toutes les connexions
 *      sont plateforme. Le champ `connection.organizationId` est toujours
 *      `null`.
 *    - Si l'org n'a **aucune** souscription active → `outcome='failed'`
 *      avec `reason='no_subscription'`, sans essayer aucune route.
 *    - Si l'org a des souscriptions mais **aucune ne couvre la capacité**
 *      → `outcome='failed'` avec `reason='capability_not_covered'`.
 *    - Sinon, seules les routes pointant vers un provider souscrit ET
 *      couvert par le plan sont exécutées. Le fallback reste possible.
 *    - **En system mode**, on saute la vérification de souscription et
 *      on charge TOUTES les routes plateforme — le fallback reste aussi
 *      possible.
 *
 * À respecter :
 *   - **Jamais de faux succès** : `status='confirmed'` seulement si
 *     l'adaptateur retourne explicitement `confirmed`. Un timeout →
 *     `failed`, jamais `confirmed`.
 *   - **Circuit breaker** : si `integration_health.state='open'` et
 *     `next_probe_at > now()`, on **skip** la route. Si
 *     `next_probe_at <= now()`, on passe en `half_open` et on tente
 *     une sonde unique.
 *   - **Timeout** : `capabilities.timeout_ms` (500–120 000 ms). Utilise
 *     `AbortSignal` + `Promise.race` pour borner le temps.
 *   - **Retries** : `capabilities.max_retries` (0–10). Backoff
 *     exponentiel : `min(200 × 2^attempt, 5000)` ms.
 *   - **Secrets** : l'adaptateur résout `connection.secretReference` via
 *     `SecretResolver` (Phase 3.8). Aucun secret n'apparaît dans les logs.
 *   - **Append-only** : `integration_exchanges` est append-only (trigger
 *     `reject_mutation`). Best-effort : un échec d'INSERT ne bloque pas
 *     l'exécution.
 *   - **Correlation** : `correlationId` propagé dans tous les échanges.
 *   - **Logs mode système** : chaque appel `skipSubscriptionCheck=true`
 *     est loggué en `log` (niveau normal) avec préfixe `[SYSTEM MODE]`
 *     pour auditabilité — visibilité ops en un `grep`.
 *
 * Dépend de :
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContextRunner`)
 *   - `apps/api/src/integrations/integration-adapter.ts` (types + tokens)
 *   - `@nestjs/common` (`Injectable`, `Inject`, `Optional`, `Logger`)
 *
 * Ressources DB touchées :
 *   - `integration_subscriptions` (lecture — SEULEMENT en user mode)
 *   - `integration_plans` (lecture — SEULEMENT en user mode)
 *   - `integration_routes` (lecture — toujours)
 *   - `integration_capabilities` (lecture — toujours)
 *   - `integration_connections` (lecture — toujours)
 *   - `integration_providers` (lecture — toujours)
 *   - `integration_health` (lecture/écriture — toujours)
 *   - `integration_exchanges` (écriture — toujours)
 *
 * Migrations d'origine :
 *   - `0009_platform`
 *   - `0015_integration_routing`
 *   - `0023_integration_addons` (souscriptions, plans, refactor connections)
 */

import { Inject, Injectable, Logger, Optional } from '@nestjs/common';

import { TenantContextRunner } from '../database/tenant-context.js';
import {
  INTEGRATION_ADAPTERS,
  IntegrationAccessNotConfirmedError,
  IntegrationTimeoutError,
  type IntegrationAdapter,
  type IntegrationConnectionInfo,
  type IntegrationContext,
  type IntegrationError,
  type IntegrationResult,
  type IntegrationStatus,
} from './integration-adapter.js';

// ════════════════════════════════════════════════════════════════════════════
// TYPES D'ENTRÉE / SORTIE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Entrée de `RouteExecutor.execute()`.
 */
export interface ExecuteInput {
  /**
   * Code de la capacité (`payment.collect`, `tax.declaration.submit`, …).
   * DOIT exister dans `integration_capability_types` ET être inclus dans
   * `included_capabilities` d'au moins un plan souscrit par l'org
   * (user mode) — ou dans les routes plateforme (system mode).
   */
  readonly capability: string;

  /**
   * UUID de l'organisation requérante.
   *
   * - **User mode** : l'org active du user (`ctx.organizationId`).
   *   Sert à filtrer les souscriptions et les routes org-spécifiques.
   * - **System mode** : `SYSTEM_ORGANIZATION_ID`
   *   (`00000000-0000-0000-0000-000000000000`). Aucune route
   *   org-spécifique ne matchera (aucune org ne porte cet UUID), seules
   *   les routes plateforme (`organization_id IS NULL`) sont retenues.
   *
   * Utilisé pour : (1) vérifier la souscription en user mode, (2)
   * filtrer les routes org-spécifiques dans les deux modes, (3) la RLS
   * (mais les tables de référence sont globales — RLS = TRUE).
   */
  readonly organizationId: string;

  /**
   * Code pays ISO 3166-1 alpha-2 (facultatif).
   * Filtré dans `integration_routes.country_code`.
   */
  readonly countryCode?: string;

  /**
   * Payload métier transmis à l'adaptateur.
   * DOIT être JSON-sérialisable, sans PII inutile ni secrets.
   */
  readonly payload: Readonly<Record<string, unknown>>;

  /**
   * Objet métier concerné (facultatif) — pour `integration_exchanges`.
   * Ex. `{ type: 'payment_attempt', id: '<uuid>' }`.
   */
  readonly relatedObject?: {
    readonly type: string;
    readonly id: string;
  };

  /**
   * Identifiant de corrélation (facultatif).
   * Si absent, un UUID v4 est généré.
   */
  readonly correlationId?: string;

  /**
   * ⚠️ **INTERNAL — bypass de la vérification de souscription**.
   *
   * Réservé **exclusivement** aux appels SYSTÈME plateforme :
   *   - `SyncExchangeRatesWorker` (@Cron 6h UTC, capability `fx.rates.fetch`)
   *   - futurs jobs d'administration (audit, cleanup)
   *
   * **JAMAIS depuis un contrôleur HTTP** — un user authentifié ne doit
   * pas pouvoir contourner le paywall (le guard HTTP ne "connaît" pas
   * cette notion de système). Le flag doit être hardcodé par un worker
   * ou un use-case interne, jamais propagé depuis `req.body` /
   * `req.query` / `req.params`.
   *
   * Comportement :
   *   - `false` (défaut) → flow normal : exige une souscription active
   *     couvrant `capability`. Retour `failed/no_subscription` ou
   *     `failed/capability_not_covered` sinon.
   *   - `true` → charge TOUTES les routes plateforme (`organization_id
   *     IS NULL`, `is_enabled = true`), ignore les souscriptions.
   *     Le check `access_confirmed` (contrat provider) reste actif.
   *     Le circuit breaker reste actif. Les retry/timeout restent
   *     actifs. Seul le gate payant saute.
   *
   * Log : chaque appel en system mode est tracé en `log` (niveau
   * normal) avec préfixe `[SYSTEM MODE]` pour auditabilité ops.
   */
  readonly skipSubscriptionCheck?: boolean;
}

/**
 * Résultat détaillé d'un essai sur une route.
 */
export interface RouteAttempt {
  /** Index dans la chaîne de routes (1-based). */
  readonly routeStep: number;
  /** Code de l'adaptateur appelé (`notchpay`, `mtn_momo_cm`…). */
  readonly providerCode: string;
  /** Mode (`live`, `sandbox`, …). */
  readonly mode: string;
  /** Durée de l'essai complet (avec retries) en ms. */
  readonly durationMs: number;
  /** Résultat normalisé. */
  readonly status: IntegrationStatus | 'skipped';
  /** Nombre de tentatives effectives. */
  readonly attempts: number;
  /** Message d'erreur (sans PII). */
  readonly error?: string;
}

/**
 * Résultat final de `execute()`.
 *
 * - `outcome='confirmed'` : un adaptateur a réussi **et le système externe
 *   a confirmé** (`providerReference` peuplé).
 * - `outcome='pending'`   : un adaptateur a accepté, mais la confirmation
 *   est différée (webhook ou polling).
 * - `outcome='failed'`    : aucune route n'a réussi, ou l'org n'est pas
 *   autorisée (voir `reason`).
 * - `outcome='fallback'`  : une fallback (manuelle ou queue) a été
 *   appliquée après échec de toutes les routes.
 */
export type ExecuteOutcome = 'confirmed' | 'pending' | 'failed' | 'fallback';

/**
 * Raison d'un échec — aide au diagnostic sans changer l'`outcome`.
 *
 * - `no_subscription`       : l'org n'a aucune souscription active
 *                             (user mode uniquement).
 * - `capability_not_covered`: aucune souscription ne couvre la capacité
 *                             (user mode uniquement).
 * - `no_route`              : aucune route ne correspond (routes
 *                             désactivées, ou aucun adaptateur
 *                             enregistré — les deux modes).
 * - `all_routes_failed`     : au moins une route exécutée, toutes ont
 *                             échoué (les deux modes).
 */
export type ExecuteFailureReason =
  | 'no_subscription'
  | 'capability_not_covered'
  | 'no_route'
  | 'all_routes_failed';

/**
 * Résultat final retourné par `RouteExecutor.execute()`.
 */
export interface ExecuteResult {
  /** Statut final. */
  readonly outcome: ExecuteOutcome;
  /** Référence externe si `outcome='confirmed'` ou `'pending'`. */
  readonly providerReference?: string;
  /** Détail de la fallback si `outcome='fallback'`. */
  readonly fallback?: {
    readonly kind: 'manual' | 'queue';
    readonly reason: string;
  };
  /** Raison d'un échec — présent uniquement si `outcome='failed'`. */
  readonly reason?: ExecuteFailureReason;
  /** Tous les essais effectués, dans l'ordre. */
  readonly attempts: readonly RouteAttempt[];
  /** Correlation ID utilisé (peut être celui fourni en entrée). */
  readonly correlationId: string;
}

// ════════════════════════════════════════════════════════════════════════════
// TYPES INTERNES — lignes DB
// ════════════════════════════════════════════════════════════════════════════

/**
 * Souscription active d'une organisation à un provider, avec les capacités
 * couvertes par son plan.
 */
export interface SubscriptionRow {
  /** UUID de `integration_subscriptions.id`. */
  subscription_id: string;
  /** UUID du provider souscrit (`integration_providers.id`). */
  provider_id: string;
  /** UUID du plan (`integration_plans.id`). */
  plan_id: string;
  /** Statut (`active` — filtré en amont). */
  status: string;
  /** Fin de la période facturée (NULL = illimité). */
  current_period_end: Date | null;
  /** Codes de capacités inclus dans ce plan. */
  included_capabilities: string[];
}

/** Ligne `integration_routes` JOIN capabilities + connections + providers. */
interface RouteRow {
  // integration_routes
  route_id: string;
  priority: number;
  capability_id: string | null;
  fallback_kind: string | null;
  route_enabled: boolean;
  // integration_capabilities (NULL si fallback step)
  capability_code: string | null;
  mode: string | null;
  capability_enabled: boolean | null;
  timeout_ms: number | null;
  max_retries: number | null;
  breaker_threshold: number | null;
  breaker_cooldown_seconds: number | null;
  // integration_connections (organization_id n'existe plus depuis 0023)
  connection_id: string | null;
  connection_code: string | null;
  environment: string | null;
  base_url: string | null;
  secret_reference: string | null;
  access_confirmed: boolean | null;
  // integration_providers
  provider_code: string | null;
}

/** État du circuit breaker pour une capacité. */
interface HealthState {
  state: 'closed' | 'open' | 'half_open';
  consecutive_failures: number;
  last_failure_at: Date | null;
  next_probe_at: Date | null;
}

// ════════════════════════════════════════════════════════════════════════════
// EXECUTOR
// ════════════════════════════════════════════════════════════════════════════

@Injectable()
export class RouteExecutor {
  private readonly logger = new Logger(RouteExecutor.name);

  constructor(
    private readonly runner: TenantContextRunner,
    @Optional()
    @Inject(INTEGRATION_ADAPTERS)
    private readonly adapters: readonly IntegrationAdapter[] = [],
  ) {
    this.logger.log(
      `RouteExecutor initialisé (${this.adapters.length} adaptateur(s) enregistré(s))`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POINT D'ENTRÉE PUBLIC
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute la chaîne de routes pour une capacité donnée.
   *
   * **Deux modes** (voir JSDoc `ExecuteInput.skipSubscriptionCheck`) :
   *
   *   1. **User mode** (défaut) — charge les souscriptions actives de
   *      l'org, filtre celles couvrant la capacité, ne garde que les
   *      routes des providers souscrits. Échec `no_subscription` /
   *      `capability_not_covered` si gate non satisfait.
   *
   *   2. **System mode** (`skipSubscriptionCheck: true`) — saute la
   *      vérification de souscription, charge TOUTES les routes
   *      plateforme (`organization_id IS NULL`). Utilisé par les
   *      workers/jobs qui alimentent la base de façon globale (ex. sync
   *      FX 6h UTC qui bénéficie à toutes les orgs, qu'elles aient
   *      souscrit ou non — c'est l'ACCÈS à la conversion qui est
   *      payant, pas la sync elle-même).
   *
   * Séquence :
   *   1. Charge les souscriptions (user mode uniquement).
   *   2. Filtre celles qui couvrent la capacité (user mode uniquement).
   *   3. Charge les routes correspondantes (filtrées par providers
   *      souscrits en user mode, toutes les routes plateforme en system
   *      mode).
   *   4. Exécute les routes dans l'ordre de priorité, avec retries et
   *      breaker.
   *   5. Applique la fallback si toutes les routes ont échoué.
   *
   * @param input Capacité + payload + contexte
   * @returns Résultat final normalisé
   */
  async execute(input: ExecuteInput): Promise<ExecuteResult> {
    const correlationId = input.correlationId ?? crypto.randomUUID();
    const attempts: RouteAttempt[] = [];

    // ── 0. Détermine le mode : user (gate subscription) ou system (bypass)
    //
    //    `providerIds` est :
    //      - un tableau d'UUIDs (user mode) → filtre `ip.id = ANY($4)`
    //      - `null` (system mode) → filtre `$4 IS NULL` → toutes les
    //        routes plateforme passent
    let providerIds: readonly string[] | null = null;

    if (input.skipSubscriptionCheck === true) {
      // ── SYSTEM MODE — bypass le gate payant ─────────────────────────
      this.logger.log(
        `[SYSTEM MODE] Skip subscription check — ` +
          `capability="${input.capability}", org=${input.organizationId}`,
      );
      // `providerIds` reste null → loadRoutes chargera toutes les routes
      // plateforme (`organization_id IS NULL`).
    } else {
      // ── USER MODE — flow normal avec gate ───────────────────────────
      const subscriptions = await this.getActiveSubscriptions(
        input.organizationId,
      );

      if (subscriptions.length === 0) {
        this.logger.warn(
          `Aucune souscription active (org=${input.organizationId}, ` +
            `capability="${input.capability}")`,
        );
        return {
          outcome: 'failed',
          reason: 'no_subscription',
          attempts,
          correlationId,
        };
      }

      const covering = subscriptions.filter((s) =>
        s.included_capabilities.includes(input.capability),
      );
      if (covering.length === 0) {
        this.logger.warn(
          `Souscriptions actives (${subscriptions.length}) mais aucune ne ` +
            `couvre "${input.capability}" (org=${input.organizationId})`,
        );
        return {
          outcome: 'failed',
          reason: 'capability_not_covered',
          attempts,
          correlationId,
        };
      }

      providerIds = covering.map((s) => s.provider_id);
    }

    // ── 1. Charge les routes applicables ──────────────────────────────
    //
    //    - User mode : `providerIds` = UUIDs des providers souscrits →
    //      seules les routes de ces providers passent.
    //    - System mode : `providerIds` = null → toutes les routes
    //      plateforme passent (`$4 IS NULL OR ip.id = ANY($4)`).
    const routes = await this.loadRoutes(
      input.capability,
      input.organizationId,
      input.countryCode,
      providerIds,
    );

    if (routes.length === 0) {
      this.logger.warn(
        `Aucune route pour capability="${input.capability}" ` +
          `org=${input.organizationId} ` +
          `(mode=${input.skipSubscriptionCheck ? 'system' : 'user'})`,
      );
      return {
        outcome: 'failed',
        reason: 'no_route',
        attempts,
        correlationId,
      };
    }

    // ── 2. Parcourt les routes dans l'ordre ───────────────────────────
    let routeStep = 0;
    for (const route of routes) {
      routeStep++;

      // ── 2a. Étape de fallback → on s'arrête ici ───────────────────
      if (route.capability_id === null) {
        const kind = (route.fallback_kind ?? 'manual') as 'manual' | 'queue';
        await this.logExchange({
          connectionId: null,
          direction: 'outbound',
          operation: input.capability,
          correlationId,
          relatedObject: input.relatedObject,
          requestMeta: { capability: input.capability, route_step: routeStep },
          responseMeta: { fallback_kind: kind },
          httpStatus: null,
          errorCode: null,
          durationMs: 0,
          capabilityCode: input.capability,
          routeStep,
          attemptNo: 1,
          fallbackReason: 'all_routes_failed',
        });
        return {
          outcome: 'fallback',
          fallback: {
            kind,
            reason: `All ${routeStep - 1} upstream route(s) failed`,
          },
          attempts,
          correlationId,
        };
      }

      // ── 2b. Résout l'adaptateur ───────────────────────────────────
      if (!route.provider_code || !route.connection_id) {
        this.logger.warn(
          `Route ${route.route_id} incomplète (provider/connection NULL) — skip`,
        );
        continue;
      }

      const adapter = this.resolveAdapter(
        route.provider_code,
        input.capability,
      );
      if (!adapter) {
        this.logger.warn(
          `Aucun adaptateur pour provider="${route.provider_code}" ` +
            `capability="${input.capability}" — skip`,
        );
        continue;
      }

      // ── 2c. Vérifie access_confirmed (contrat provider) ───────────
      //
      //    ⚠️ **Actif AUSSI en system mode** — le fait d'être un job
      //    système ne dispense pas d'avoir un contrat/documentation
      //    avec le provider. Sans `access_confirmed=true`, on ne
      //    peut pas appeler l'API distante (risque juridique).
      if (!route.access_confirmed) {
        this.logger.warn(
          `Connection "${route.connection_code}" non confirmée ` +
            `(access_confirmed=false) — skip`,
        );
        attempts.push({
          routeStep,
          providerCode: route.provider_code,
          mode: route.mode ?? 'disabled',
          durationMs: 0,
          status: 'skipped',
          attempts: 0,
          error: 'access_not_confirmed',
        });
        continue;
      }

      // ── 2d. Vérifie le circuit breaker (actif AUSSI en system mode)
      const breaker = await this.checkBreaker(route.capability_id);
      if (breaker === 'skip') {
        attempts.push({
          routeStep,
          providerCode: route.provider_code,
          mode: route.mode ?? 'live',
          durationMs: 0,
          status: 'skipped',
          attempts: 0,
          error: 'circuit_breaker_open',
        });
        continue;
      }

      // ── 2e. Construit le contexte d'intégration ──────────────────
      //
      //    Depuis 0023, les connexions n'ont plus d'organization_id
      //    (elles sont toutes plateforme). On expose `null` pour
      //    signaler qu'il n'y a pas d'org propriétaire côté provider.
      const connection: IntegrationConnectionInfo = {
        id: route.connection_id,
        code: route.connection_code ?? '',
        environment: (route.environment ?? 'sandbox') as
          'sandbox' | 'production',
        baseUrl: route.base_url,
        secretReference: route.secret_reference,
        organizationId: null,
        accessConfirmed: route.access_confirmed,
      };

      const context: IntegrationContext = {
        connection,
        correlationId,
        capability: input.capability,
        organizationId: input.organizationId,
        countryCode: input.countryCode,
        relatedObject: input.relatedObject,
      };

      // ── 2f. Exécute avec retries ─────────────────────────────────
      const result = await this.executeRoute(
        adapter,
        context,
        input.payload,
        route,
        routeStep,
        breaker === 'probe',
      );

      attempts.push({
        routeStep,
        providerCode: route.provider_code,
        mode: route.mode ?? 'live',
        durationMs: result.durationMs,
        status: result.status,
        attempts: result.attempts,
        error: result.error?.message,
      });

      // ── 2g. Succès ou pending → on retourne ──────────────────────
      if (result.status === 'confirmed' || result.status === 'pending') {
        return {
          outcome: result.status,
          providerReference: result.providerReference,
          attempts,
          correlationId,
        };
      }

      // ── 2h. Échec → passe à la route suivante ────────────────────
      this.logger.warn(
        `Route ${routeStep} (${route.provider_code}) échouée : ` +
          `${result.error?.message ?? 'unknown'}`,
      );
    }

    // ── 3. Aucune route n'a réussi, pas de fallback configurée ────────
    return {
      outcome: 'failed',
      reason: 'all_routes_failed',
      attempts,
      correlationId,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SOUSCRIPTIONS
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge les souscriptions **actives et non expirées** d'une organisation,
   * avec les capacités couvertes par leur plan.
   *
   * ⚠️ **Appelée UNIQUEMENT en user mode** — en system mode
   *    (`skipSubscriptionCheck: true`), le gate est by-passé et cette
   *    méthode n'est pas invoquée.
   *
   * Règles de filtrage :
   *   - `status = 'active'`
   *   - `current_period_end IS NULL` (illimité) OU `current_period_end > now()`
   *
   * ⚠️ Ne filtre PAS par capacité — c'est au caller (`execute()`) de
   *    vérifier que `included_capabilities` contient le code demandé.
   *    Cela permet à `execute()` de distinguer « pas de souscription »
   *    de « souscription mais capacité non couverte ».
   *
   * ⚠️ Méthode publique — peut être appelée par les use-cases des features
   *    pour afficher la liste des add-ons actifs d'une org.
   *
   * @param organizationId UUID de l'organisation
   * @returns Souscriptions actives avec `included_capabilities`
   */
  async getActiveSubscriptions(
    organizationId: string,
  ): Promise<SubscriptionRow[]> {
    return this.runner.run(
      { userId: null, organizationIds: [organizationId] },
      async (q) => {
        const { rows } = await q.query<SubscriptionRow>(
          `SELECT
             s.id                  AS subscription_id,
             s.provider_id,
             s.plan_id,
             s.status,
             s.current_period_end,
             p.included_capabilities
           FROM integration_subscriptions s
           JOIN integration_plans p ON p.id = s.plan_id
           WHERE s.organization_id = $1
             AND s.status = 'active'
             AND (s.current_period_end IS NULL OR s.current_period_end > now())`,
          [organizationId],
        );
        return rows;
      },
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CHARGEMENT DES ROUTES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Charge les routes applicables depuis `integration_routes` + jointures.
   *
   * **Deux comportements selon `providerIds`** :
   *
   *   - **`providerIds = [uuid1, uuid2, ...]`** (user mode) :
   *     seules les routes pointant vers ces providers sont retournées
   *     (clause `ip.id = ANY($4::uuid[])`). Un provider non souscrit est
   *     exclu même si sa route est `is_enabled = TRUE`.
   *
   *   - **`providerIds = null`** (system mode) :
   *     toutes les routes plateforme sont retournées (clause
   *     `$4::uuid[] IS NULL OR ip.id = ANY($4::uuid[])` — le `IS NULL`
   *     à gauche fait que tout passe). Les routes org-spécifiques
   *     restent filtrées par `organization_id IS NULL` (system mode
   *     passe l'orgId nil → aucune route org-spécifique ne matche, ce
   *     qui est le comportement voulu).
   *
   * Filtre (dans les deux modes) :
   *   - `capability_code = $1`
   *   - `is_enabled = TRUE`
   *   - `country_code IS NULL OR country_code = $2`
   *   - `organization_id IS NULL OR organization_id = $3`
   *   - **Fallback steps** (`capability_id IS NULL`) → toujours retournés.
   *
   * Si `routes.length === 0`, `execute()` renvoie `failed/no_route`.
   *
   * Tri : `priority ASC` (les plus petites priorités d'abord).
   *
   * @param capability         Code de capacité
   * @param organizationId     UUID de l'org (RLS + routes org)
   * @param countryCode        Code pays (filtre `country_code`)
   * @param providerIds        UUIDs des providers souscrits (user mode)
   *                           OU `null` (system mode → toutes les routes
   *                           plateforme)
   */
  private async loadRoutes(
    capability: string,
    organizationId: string,
    countryCode: string | undefined,
    providerIds: readonly string[] | null,
  ): Promise<RouteRow[]> {
    return this.runner.run(
      { userId: null, organizationIds: [organizationId] },
      async (q) => {
        const { rows } = await q.query<RouteRow>(
          `SELECT
             r.id                              AS route_id,
             r.priority,
             r.capability_id,
             r.fallback_kind,
             r.is_enabled                      AS route_enabled,
             c.capability_code,
             c.mode,
             c.is_enabled                      AS capability_enabled,
             c.timeout_ms,
             c.max_retries,
             c.breaker_threshold,
             c.breaker_cooldown_seconds,
             ic.id                             AS connection_id,
             ic.code                           AS connection_code,
             ic.environment,
             ic.base_url,
             ic.secret_reference,
             ic.access_confirmed,
             ip.code                           AS provider_code
           FROM integration_routes r
           LEFT JOIN integration_capabilities c
             ON c.id = r.capability_id
           LEFT JOIN integration_connections ic
             ON ic.id = c.connection_id
           LEFT JOIN integration_providers ip
             ON ip.id = ic.provider_id
           WHERE r.capability_code = $1
             AND r.is_enabled = TRUE
             AND (r.country_code IS NULL OR r.country_code = $2)
             AND (r.organization_id IS NULL OR r.organization_id = $3)
             AND (
               r.capability_id IS NULL
               OR $4::uuid[] IS NULL
               OR ip.id = ANY($4::uuid[])
             )
           ORDER BY r.priority ASC`,
          [capability, countryCode ?? null, organizationId, providerIds],
        );
        return rows;
      },
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CIRCUIT BREAKER
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Évalue l'état du circuit breaker pour une capacité.
   *
   * ⚠️ **Actif dans les deux modes** (user et system) — un provider en
   *    panne ne doit pas être martelé, même par un job système. Seul le
   *    gate de souscription diffère entre les modes.
   *
   * @returns
   *   - `'proceed'` : breaker fermé → tentative normale
   *   - `'probe'`   : breaker half-open (cooldown écoulé) → sonde unique
   *   - `'skip'`    : breaker ouvert (cooldown pas écoulé) → ignorer
   */
  private async checkBreaker(
    capabilityId: string,
  ): Promise<'proceed' | 'probe' | 'skip'> {
    const state = await this.runner.run(
      { userId: null, organizationIds: [] },
      async (q) => {
        const { rows } = await q.query<HealthState>(
          `SELECT state, consecutive_failures, last_failure_at, next_probe_at
             FROM integration_health
            WHERE capability_id = $1`,
          [capabilityId],
        );
        return rows[0] ?? null;
      },
    );

    if (!state) return 'proceed';
    if (state.state === 'closed') return 'proceed';
    if (state.state === 'half_open') return 'probe';

    const now = Date.now();
    if (state.next_probe_at && state.next_probe_at.getTime() <= now) {
      return 'probe';
    }
    return 'skip';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EXÉCUTION D'UNE ROUTE (avec retries)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Exécute une route avec retries bornés et timeout.
   *
   * ⚠️ **Logique identique dans les deux modes** (user et system) — seule
   *    la sélection des routes (et donc les `route` passées ici) diffère.
   *
   * @param adapter       Adaptateur à appeler
   * @param context       Contexte d'intégration
   * @param payload       Payload métier
   * @param route         Ligne de route complète
   * @param routeStep     Index dans la chaîne (1-based)
   * @param isProbe       Vrai si le breaker est en half-open
   */
  private async executeRoute(
    adapter: IntegrationAdapter,
    context: IntegrationContext,
    payload: Readonly<Record<string, unknown>>,
    route: RouteRow,
    routeStep: number,
    isProbe: boolean,
  ): Promise<{
    status: IntegrationStatus;
    providerReference?: string;
    error?: IntegrationError;
    durationMs: number;
    attempts: number;
  }> {
    const timeoutMs = route.timeout_ms ?? 10_000;
    const maxRetries = route.max_retries ?? 3;
    const breakerThreshold = route.breaker_threshold ?? 5;
    const breakerCooldown = route.breaker_cooldown_seconds ?? 60;

    const startedAt = Date.now();
    let lastError: IntegrationError | undefined;

    // ── Retries (0 à maxRetries inclus) ──────────────────────────────
    const totalAttempts = maxRetries + 1;
    for (let attempt = 1; attempt <= totalAttempts; attempt++) {
      const attemptStart = Date.now();

      try {
        const result = await this.withTimeout(
          (signal) => adapter.collect({ payload, context, signal }),
          timeoutMs,
        );

        const durationMs = Date.now() - attemptStart;

        await this.logExchange({
          connectionId: context.connection.id,
          direction: 'outbound',
          operation: 'collect',
          correlationId: context.correlationId,
          relatedObject: context.relatedObject,
          requestMeta: {
            capability: context.capability,
            attempt,
            route_step: routeStep,
            provider: adapter.providerCode,
          },
          responseMeta: {
            status: result.status,
            provider_reference: result.providerReference,
            ...(result.metadata ?? {}),
          },
          httpStatus: result.error?.httpStatus ?? null,
          errorCode: result.error?.code ?? null,
          durationMs,
          capabilityCode: route.capability_id!,
          routeStep,
          attemptNo: attempt,
          fallbackReason: null,
        });

        // Succès confirmé / pending
        if (result.status === 'confirmed' || result.status === 'pending') {
          if (!isProbe) {
            await this.updateHealthOnSuccess(route.capability_id!);
          } else {
            await this.updateHealthOnSuccess(route.capability_id!, true);
          }
          return {
            status: result.status,
            providerReference: result.providerReference,
            durationMs: Date.now() - startedAt,
            attempts: attempt,
          };
        }

        // Échec (failed ou rejected)
        lastError = result.error;
        if (result.status === 'rejected') {
          // Échec définitif → pas de retry
          await this.updateHealthOnFailure(
            route.capability_id!,
            result.error?.code ?? 'rejected',
            breakerThreshold,
            breakerCooldown,
          );
          return {
            status: 'rejected',
            error: lastError,
            durationMs: Date.now() - startedAt,
            attempts: attempt,
          };
        }
        // failed → retry
      } catch (err: unknown) {
        const durationMs = Date.now() - attemptStart;

        const errorCode =
          err instanceof IntegrationTimeoutError
            ? 'timeout'
            : err instanceof IntegrationAccessNotConfirmedError
              ? 'access_not_confirmed'
              : 'network_error';

        await this.logExchange({
          connectionId: context.connection.id,
          direction: 'outbound',
          operation: 'collect',
          correlationId: context.correlationId,
          relatedObject: context.relatedObject,
          requestMeta: {
            capability: context.capability,
            attempt,
            route_step: routeStep,
            provider: adapter.providerCode,
          },
          responseMeta: { error: (err as Error).message },
          httpStatus: null,
          errorCode,
          durationMs,
          capabilityCode: route.capability_id!,
          routeStep,
          attemptNo: attempt,
          fallbackReason: null,
        });

        lastError = {
          code: errorCode,
          message: (err as Error).message,
        };
      }

      // Backoff exponentiel (sauf dernier attempt)
      if (attempt < totalAttempts) {
        const backoffMs = Math.min(200 * Math.pow(2, attempt - 1), 5_000);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }

    // ── Toutes les tentatives ont échoué ─────────────────────────────
    await this.updateHealthOnFailure(
      route.capability_id!,
      lastError?.code ?? 'unknown',
      breakerThreshold,
      breakerCooldown,
    );

    return {
      status: 'failed',
      error: lastError ?? {
        code: 'unknown',
        message: 'All retry attempts failed',
      },
      durationMs: Date.now() - startedAt,
      attempts: totalAttempts,
    };
  }

  /**
   * Enveloppe un appel dans un timeout via `AbortSignal` + `Promise.race`.
   */
  private async withTimeout<T>(
    fn: (signal: AbortSignal) => Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await Promise.race([
        fn(controller.signal),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new IntegrationTimeoutError('unknown', timeoutMs)),
            timeoutMs,
          ),
        ),
      ]);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HEALTH UPDATES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Marque la capacité comme saine (breaker fermé).
   */
  private async updateHealthOnSuccess(
    capabilityId: string,
    resetHalfOpen = false,
  ): Promise<void> {
    try {
      await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          await q.query(
            `UPDATE integration_health
                SET state = 'closed',
                    consecutive_failures = 0,
                    last_success_at = now(),
                    last_error_code = NULL,
                    opened_at = NULL,
                    next_probe_at = NULL,
                    updated_at = now()
              WHERE capability_id = $1
                ${resetHalfOpen ? "AND state IN ('half_open', 'open')" : ''}`,
            [capabilityId],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Health update success échoué (capability=${capabilityId}) : ` +
          `${(err as Error).message}`,
      );
    }
  }

  /**
   * Incrémente le compteur d'échecs et ouvre le breaker si seuil atteint.
   */
  private async updateHealthOnFailure(
    capabilityId: string,
    errorCode: string,
    threshold: number,
    cooldownSeconds: number,
  ): Promise<void> {
    try {
      await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          await q.query(
            `INSERT INTO integration_health
               (capability_id, state, consecutive_failures, last_failure_at,
                last_error_code, opened_at, next_probe_at, updated_at)
             VALUES ($1, 'closed', 1, now(), $2, NULL, NULL, now())
             ON CONFLICT (capability_id) DO UPDATE
               SET consecutive_failures = integration_health.consecutive_failures + 1,
                   last_failure_at = now(),
                   last_error_code = EXCLUDED.last_error_code,
                   state = CASE
                     WHEN integration_health.consecutive_failures + 1 >= $3
                       THEN 'open'
                     ELSE integration_health.state
                   END,
                   opened_at = CASE
                     WHEN integration_health.consecutive_failures + 1 >= $3
                          AND integration_health.state = 'closed'
                       THEN now()
                     ELSE integration_health.opened_at
                   END,
                   next_probe_at = CASE
                     WHEN integration_health.consecutive_failures + 1 >= $3
                       THEN now() + make_interval(secs => $4)
                     ELSE integration_health.next_probe_at
                   END,
                   updated_at = now()`,
            [capabilityId, errorCode, threshold, cooldownSeconds],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Health update failure échoué (capability=${capabilityId}) : ` +
          `${(err as Error).message}`,
      );
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EXCHANGE LOGGING (best-effort)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Insère une ligne `integration_exchanges` (append-only).
   *
   * Best-effort : un échec d'INSERT est logué mais ne bloque pas
   * l'exécution (l'effet métier a déjà eu lieu côté distant).
   *
   * ⚠️ **Actif dans les deux modes** (user et system) — un exchange
   *    système doit aussi être auditable. Les `correlationId` permettent
   *    de tracer les appels cron ↔ tentatives.
   */
  private async logExchange(input: {
    connectionId: string | null;
    direction: 'outbound' | 'inbound';
    operation: string;
    correlationId: string;
    relatedObject?: { type: string; id: string };
    requestMeta: Record<string, unknown>;
    responseMeta: Record<string, unknown>;
    httpStatus: number | null;
    errorCode: string | null;
    durationMs: number;
    capabilityCode: string;
    routeStep: number;
    attemptNo: number;
    fallbackReason: string | null;
  }): Promise<void> {
    if (input.connectionId === null) {
      // Fallback step — pas de connection associée, on skip l'INSERT
      return;
    }

    try {
      await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          await q.query(
            `INSERT INTO integration_exchanges
               (connection_id, direction, operation, correlation_id,
                related_object_type, related_object_id,
                request_meta, response_meta, http_status, error_code,
                duration_ms, capability_code, route_step, attempt_no,
                fallback_reason)
             VALUES
               ($1, $2::exchange_direction, $3, $4,
                $5, $6,
                $7::jsonb, $8::jsonb, $9, $10,
                $11, $12, $13, $14,
                $15)`,
            [
              input.connectionId,
              input.direction,
              input.operation,
              input.correlationId,
              input.relatedObject?.type ?? null,
              input.relatedObject?.id ?? null,
              JSON.stringify(input.requestMeta),
              JSON.stringify(input.responseMeta),
              input.httpStatus,
              input.errorCode,
              input.durationMs,
              input.capabilityCode,
              input.routeStep,
              input.attemptNo,
              input.fallbackReason,
            ],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Exchange log échoué (correlation=${input.correlationId}) : ` +
          `${(err as Error).message}`,
      );
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RESOLUTION D'ADAPTATEUR
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Trouve l'adaptateur enregistré pour un `(providerCode, capability)`.
   *
   * Vérifie que l'adaptateur déclare la capacité en mode non `disabled`.
   */
  private resolveAdapter(
    providerCode: string,
    capability: string,
  ): IntegrationAdapter | null {
    for (const adapter of this.adapters) {
      if (adapter.providerCode !== providerCode) continue;
      const cap = adapter.capabilities.find((c) => c.code === capability);
      if (!cap) continue;
      if (cap.mode === 'disabled') continue;
      return adapter;
    }
    return null;
  }
}
