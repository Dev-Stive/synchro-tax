/**
 * Rôle : Cas d'usage **worker** de synchronisation des taux de change.
 * Récupère les taux pour toutes les paires `(currency, XAF)` via le
 * système d'intégration (`RouteExecutor` + capability `fx.rates.fetch`),
 * puis insère les nouveaux taux (append-only strict). Déclenché par un
 * cron (`apps/api/src/workers/sync-exchange-rates.ts`, Vague 7) — PAS
 * d'endpoint HTTP direct dans ce module (voir plan).
 *
 * ⚠️ **Worker-only — pas d'exposition HTTP** dans `reference.module.ts`.
 *    Le plan autorise un contrôleur admin plateforme OPTIONNEL
 *    (`PlatformReferenceController`, Vague 5bis) si un déclenchement
 *    manuel est souhaité — ce use-case est réutilisé tel quel dans ce
 *    cas.
 *
 * ⚠️ **Append-only strict — `updated` toujours 0** : la table
 *    `exchange_rates` a un trigger `exchange_rates_append_only` qui
 *    refuse UPDATE et DELETE. Une correction = INSERT d'un nouveau
 *    taux à une `rate_date` différente. Le champ `updated` du retour
 *    est donc **constamment 0** (documenté pour que les clients ne
 *    soient pas surpris).
 *
 * ⚠️ **Pas de ré-invention des concepts d'intégration** — on réutilise
 *    `RouteExecutor.execute()` (Vague 3.5) qui fournit déjà :
 *    - Circuit breaker par capacité (`integration_health`)
 *    - Retry borné avec backoff exponentiel
 *    - Fallback (manuel / queue)
 *    - Journalisation `integration_exchanges` (append-only)
 *    - Sélection du bon adaptateur selon `integration_routes`
 *    Le use-case ne parle PAS directement aux adaptateurs — il appelle
 *    `execute()` avec la capability `fx.rates.fetch`.
 *
 * ⚠️ **Contrat `providerReference`** (fixé par ce use-case, à respecter
 *    par `FxRatesProviderAdapter` en Phase 3.8) :
 *    Le `providerReference` retourné par `RouteExecutor.execute()` DOIT
 *    être une **string JSON** contenant un tableau d'objets :
 *
 *    ```json
 *    [
 *      {
 *        "base": "EUR",
 *        "quote": "XAF",
 *        "rate": "655.9570000000",
 *        "rateDate": "2026-01-15",
 *        "source": "central_bank",
 *        "sourceReference": "BEAC — 2026-01-15"
 *      },
 *      ...
 *    ]
 *    ```
 *
 *    Le use-case parse ce JSON, insère chaque taux, et compte. Un
 *    JSON invalide est traité comme un échec (toutes les paires
 *    finissent dans `errors[]`).
 *
 * ⚠️ **Pré-filtrage — paires déjà synchronisées** :
 *    Avant d'appeler `RouteExecutor`, on utilise
 *    `listLatestForPairs()` pour identifier les paires déjà présentes
 *    avec `rateDate >= targetDate` → marquées `skipped` (pas de
 *    ré-appel réseau inutile).
 *
 * ⚠️ **`SYSTEM_ORGANIZATION_ID`** — `RouteExecutor.execute()` exige
 *    un `organizationId` non-null (pour le filtrage des routes
 *    org-spécifiques). Le sync FX est **plateforme-level** (toutes les
 *    orgs bénéficient du même taux) — on passe le nil UUID
 *    `'00000000-0000-0000-0000-000000000000'` qui ne matchera aucune
 *    route org-spécifique, mais matchera toutes les routes
 *    plateforme (`organization_id IS NULL`).
 *
 * ⚠️ **XAF = devise de référence** — si XAF n'est pas dans
 *    `currencies.listEnabled()`, c'est une **erreur de configuration**
 *    (le seed `0004_reference_data` garantit XAF activée). On lève
 *    **500** `reference.xaf_not_enabled` — ne JAMAIS ignorer
 *    silencieusement (aucune paire ne pourrait être calculée).
 *
 * ⚠️ **Gestion des conflits (23505)** — race condition possible avec
 *    une autre instance worker. Un doublon sur
 *    `(base, quote, rate_date, source)` est **compté en `skipped`**
 *    (idempotence — le taux est déjà là, c'est correct). Autres
 *    erreurs PG → ajoutées à `errors[]` sans interrompre le batch.
 *
 * ⚠️ **Provider retourné dans `errors[]`** — provient de
 *    `result.attempts[last].providerCode`. Si `RouteExecutor` n'a fait
 *    aucun essai (aucune route configurée), `provider='unknown'`.
 *
 * Dépend de :
 *   - `../exchange-rates/exchange-rates.repository.ts`
 *     (`listLatestForPairs`, `insert`)
 *   - `../currencies/currencies.repository.ts` (`listEnabled`)
 *   - `../exchange-rates/exchange-rates.dto.ts`
 *     (`SyncExchangeRatesDto`, `SyncExchangeRatesResponse`,
 *     `ExchangeRateSource`)
 *   - `../../../integrations/route-executor.ts` (`RouteExecutor`,
 *     `ExecuteResult`, `ExecuteOutcome`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContext` —
 *     contexte technique pour les repos)
 *
 * Ressources DB touchées :
 *   - `currencies` (SELECT — liste des devises actives)
 *   - `exchange_rates` (SELECT batch + INSERT multiples)
 *   - `integration_routes`, `integration_capabilities`,
 *     `integration_connections`, `integration_health`,
 *     `integration_exchanges` (via `RouteExecutor` — déjà géré)
 *
 * Migrations d'origine :
 *   - `0004_reference_data` (seed XAF + EUR→XAF fixe)
 *   - `0011_row_level_security`
 *   - `0015_integration_routing`
 */

import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { RouteExecutor } from '../../../integrations/route-executor';
import { CurrenciesRepository } from '../currencies/currencies.repository';
import type {
  ExchangeRateSource,
  SyncExchangeRatesDto,
  SyncExchangeRatesResponse,
} from '../exchange-rates/exchange-rates.dto';
import { ExchangeRatesRepository } from '../exchange-rates/exchange-rates.repository';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Devise de référence du système — toutes les paires synchronisées sont
 * `(currency, XAF)`. Doit être activée dans `currencies` (seed
 * `0004_reference_data` le garantit).
 */
const REFERENCE_CURRENCY = 'XAF';

/**
 * Nil UUID — passé à `RouteExecutor.execute()` comme `organizationId`
 * factice. Puisque le sync est plateforme-level (pas d'org réelle),
 * ce UUID ne matchera aucune route org-spécifique
 * (`integration_routes.organization_id = $3`) mais matchera toutes les
 * routes plateforme (`organization_id IS NULL`).
 */
const SYSTEM_ORGANIZATION_ID = '00000000-0000-0000-0000-000000000000';

/**
 * Capability exécutée via `RouteExecutor` — définie dans
 * `integration_capability_types` (migration `0015`).
 * Format `<domain>.<action>`.
 */
const FX_RATES_FETCH_CAPABILITY = 'fx.rates.fetch';

/**
 * Code SQLSTATE pour violation de contrainte d'unicité (`UNIQUE`
 * constraint). Levé sur
 * `exchange_rates_base_currency_quote_currency_rate_date_sourc_key`.
 * Sur un sync concurrent, ce code signifie « déjà inséré par une autre
 * instance » → skip idempotent.
 */
const SQLSTATE_UNIQUE_VIOLATION = '23505';

/**
 * Structure attendue dans `providerReference` (voir la JSDoc en tête
 * de fichier). Documenté comme type interne pour la validation du
 * JSON parsé.
 */
interface FxRatePayload {
  base: string;
  quote: string;
  rate: string;
  rateDate: string;
  source: ExchangeRateSource;
  sourceReference: string;
}

/**
 * Entrée de `errors[]` — une erreur par (provider, paire).
 */
interface SyncError {
  provider: string;
  pair: string;
  message: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// USE-CASE
// ══════════════════════════════════════════════════════════════════════════════

@Injectable()
export class SyncExchangeRatesUseCase {
  private readonly logger = new Logger(SyncExchangeRatesUseCase.name);

  constructor(
    private readonly rates: ExchangeRatesRepository,
    private readonly currencies: CurrenciesRepository,
    private readonly routeExecutor: RouteExecutor,
  ) {}

  /**
   * Synchronise les taux de change pour toutes les paires
   * `(currency, XAF)` à la date `dto.date` (défaut aujourd'hui).
   *
   * @param dto `{ providers?, date? }` — providers vide = tous,
   *            date omise = aujourd'hui
   * @returns `{ inserted, updated: 0, skipped, errors }` — `updated`
   *          toujours 0 (append-only)
   *
   * @throws InternalServerErrorException (500) si XAF n'est pas
   *         activée dans `currencies` (erreur de configuration —
   *         le seed doit garantir ceci)
   */
  async execute(dto: SyncExchangeRatesDto): Promise<SyncExchangeRatesResponse> {
    // ── 1. Date cible ─────────────────────────────────────────────────
    const targetDate = dto.date ?? todayIso();

    // ── 2. Contexte technique (lecture + INSERT plateforme-level) ─────
    //    userId: null — c'est un worker, pas une opération utilisateur
    //    organizationIds: [] — les tables de référence n'utilisent PAS
    //      app_organization_ids() dans leurs policies (globales)
    const ctx: TenantContext = {
      userId: null,
      organizationIds: [],
    };

    // ── 3. Charge les devises actives ─────────────────────────────────
    const enabledCurrencies = await this.currencies.listEnabled(ctx);

    // ── 4. Vérifie que XAF est activée (config error si absent) ───────
    const xaf = enabledCurrencies.find((c) => c.code === REFERENCE_CURRENCY);
    if (!xaf) {
      throw new InternalServerErrorException({
        type: 'https://guc.cm/errors/internal',
        title: 'Configuration invalide',
        status: 500,
        detail:
          `La devise de référence "${REFERENCE_CURRENCY}" n'est pas activée ` +
          `dans currencies. Vérifier le seed 0004_reference_data.sql. ` +
          `La synchronisation des taux est impossible sans devise pivot.`,
        code: 'reference.xaf_not_enabled',
      });
    }

    // ── 5. Construit les paires à synchroniser ────────────────────────
    const allPairs = enabledCurrencies
      .filter((c) => c.code !== REFERENCE_CURRENCY)
      .map((c) => ({
        baseCurrency: c.code,
        quoteCurrency: REFERENCE_CURRENCY,
      }));

    if (allPairs.length === 0) {
      this.logger.log(
        `Sync FX ${targetDate} : aucune paire à synchroniser (seule XAF active)`,
      );
      return { inserted: 0, updated: 0, skipped: 0, errors: [] };
    }

    // ── 6. Pré-filtrage — paires déjà synchronisées ───────────────────
    //    Si un taux existe avec rateDate >= targetDate → skip (déjà
    //    synchronisé, pas la peine de re-appeler le provider).
    const existingRates = await this.rates.listLatestForPairs(ctx, allPairs);
    const existingByPair = new Map(
      existingRates.map((r) => [
        `${r.baseCurrency}→${r.quoteCurrency}`,
        r.rateDate,
      ]),
    );

    const pairsToSync = allPairs.filter((p) => {
      const existing = existingByPair.get(
        `${p.baseCurrency}→${p.quoteCurrency}`,
      );
      return !existing || existing < targetDate;
    });

    let skipped = allPairs.length - pairsToSync.length;

    if (pairsToSync.length === 0) {
      this.logger.log(
        `Sync FX ${targetDate} : toutes les ${allPairs.length} paires déjà synchronisées — skip global`,
      );
      return { inserted: 0, updated: 0, skipped, errors: [] };
    }

    // ── 7. Accumulateur d'erreurs ─────────────────────────────────────
    //    Déclaré ici (premier point d'usage en aval), jamais modifié
    //    avant le RouteExecutor. Une entrée par (provider, paire) en
    //    échec — n'interrompt jamais le batch (best-effort).
    const errors: SyncError[] = [];

    // ── 8. Appel RouteExecutor (une seule invocation pour toutes les
    //        paires restantes) ──────────────────────────────────────────
    this.logger.log(
      `Sync FX ${targetDate} : ${pairsToSync.length} paire(s) à récupérer ` +
        `(providers=${dto.providers?.join(',') ?? 'all'})`,
    );

    const execResult = await this.routeExecutor.execute({
      capability: FX_RATES_FETCH_CAPABILITY,
      organizationId: SYSTEM_ORGANIZATION_ID,
      payload: {
        pairs: pairsToSync,
        date: targetDate,
        providers: dto.providers ?? null,
      },
    });

    // ── 9. Échec global (aucune route, ou toutes ont échoué) ──────────
    if (execResult.outcome === 'failed' || execResult.outcome === 'fallback') {
      const provider = lastProviderCode(execResult.attempts);
      const message =
        execResult.outcome === 'fallback'
          ? `Fallback applied (${execResult.fallback?.kind}): ${execResult.fallback?.reason}`
          : 'All routes failed';

      for (const pair of pairsToSync) {
        errors.push({
          provider,
          pair: `${pair.baseCurrency}→${pair.quoteCurrency}`,
          message,
        });
      }

      this.logger.warn(
        `Sync FX ${targetDate} : échec global (${execResult.outcome}) — ${pairsToSync.length} paire(s) en erreur`,
      );
      return { inserted: 0, updated: 0, skipped, errors };
    }

    // ── 10. Parse de `providerReference` (contrat JSON) ────────────────
    const fetchedRates = parseFxPayload(execResult.providerReference);
    if (fetchedRates === null) {
      const provider = lastProviderCode(execResult.attempts);
      for (const pair of pairsToSync) {
        errors.push({
          provider,
          pair: `${pair.baseCurrency}→${pair.quoteCurrency}`,
          message: `Invalid providerReference (expected JSON array of rates)`,
        });
      }
      this.logger.error(
        `Sync FX ${targetDate} : providerReference invalide (${String(execResult.providerReference).slice(0, 100)})`,
      );
      return { inserted: 0, updated: 0, skipped, errors };
    }

    // ── 11. INSERT de chaque taux (append-only, best-effort) ──────────
    let inserted = 0;
    const provider = lastProviderCode(execResult.attempts);

    for (const rate of fetchedRates) {
      try {
        await this.rates.insert(ctx, {
          baseCurrency: rate.base,
          quoteCurrency: rate.quote,
          rate: rate.rate,
          rateDate: rate.rateDate,
          source: rate.source,
          sourceReference: rate.sourceReference,
          // Worker → recordedBy = null (pas d'utilisateur à l'origine)
          recordedBy: null,
        });
        inserted++;
      } catch (err) {
        const pgCode = extractPgCode(err);
        if (pgCode === SQLSTATE_UNIQUE_VIOLATION) {
          // Race condition : une autre instance a inséré avant nous.
          // C'est OK — le taux est en base, c'est l'objectif.
          skipped++;
          this.logger.debug(
            `Sync FX ${rate.base}→${rate.quote} ${rate.rateDate} : déjà présent (race)`,
          );
        } else {
          errors.push({
            provider,
            pair: `${rate.base}→${rate.quote}`,
            message: err instanceof Error ? err.message : String(err),
          });
          this.logger.error(
            `Sync FX ${rate.base}→${rate.quote} ${rate.rateDate} : erreur INSERT (${pgCode ?? 'unknown'})`,
          );
        }
      }
    }

    this.logger.log(
      `Sync FX ${targetDate} terminée : inserted=${inserted}, ` +
        `skipped=${skipped}, errors=${errors.length}, ` +
        `provider=${provider}, correlation=${execResult.correlationId}`,
    );

    // ── 12. Réponse ───────────────────────────────────────────────────
    return {
      inserted,
      updated: 0, // append-only strict — jamais d'UPDATE
      skipped,
      errors,
    };
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ══════════════════════════════════════════════════════════════════════════════

/** Retourne la date du jour au format ISO (YYYY-MM-DD, UTC). */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Extrait le code SQLSTATE d'une erreur `pg` (propriété `.code` sur
 * l'objet `DatabaseError`). Retourne `null` si l'erreur n'est pas
 * une erreur PG typée.
 */
function extractPgCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

/**
 * Retourne le `providerCode` du dernier essai effectué par
 * `RouteExecutor`. `'unknown'` si aucun essai n'a eu lieu (aucune route
 * configurée pour la capability).
 */
function lastProviderCode(
  attempts: ReadonlyArray<{ providerCode: string }>,
): string {
  return attempts.length > 0
    ? attempts[attempts.length - 1].providerCode
    : 'unknown';
}

/**
 * Parse le `providerReference` retourné par `RouteExecutor.execute()`
 * comme un tableau de taux FX. Retourne `null` si le JSON est invalide
 * ou ne respecte pas le contrat (tableau d'objets avec les 6 champs
 * requis).
 */
function parseFxPayload(
  providerReference: string | undefined,
): FxRatePayload[] | null {
  if (!providerReference) return null;
  try {
    const parsed = JSON.parse(providerReference);
    if (!Array.isArray(parsed)) return null;
    for (const item of parsed) {
      if (
        typeof item !== 'object' ||
        item === null ||
        typeof item.base !== 'string' ||
        typeof item.quote !== 'string' ||
        typeof item.rate !== 'string' ||
        typeof item.rateDate !== 'string' ||
        typeof item.source !== 'string' ||
        typeof item.sourceReference !== 'string'
      ) {
        return null;
      }
    }
    return parsed as FxRatePayload[];
  } catch {
    return null;
  }
}
