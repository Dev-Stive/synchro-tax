/**
 * Rôle : Cas d'usage **worker** de synchronisation des taux de change.
 * Récupère les taux via `RouteExecutor` (system mode, sans gate de
 * souscription) puis les insère en append-only dans `exchange_rates`.
 * Crée automatiquement les devises manquantes (via
 * `sync_ensure_currency`, `SECURITY DEFINER`, migration `0016`).
 *
 * ⚠️ **Trigger** : `SyncExchangeRatesWorker` (`@Cron 0 6 * * *`).
 *    Aucune exposition HTTP dans ce use-case.
 *
 * ⚠️ **System mode** — l'appel `RouteExecutor.execute({ ...,
 *    skipSubscriptionCheck: true })` charge TOUTES les routes
 *    plateforme (`integration_routes.organization_id IS NULL`). Le
 *    sync alimente la base POUR TOUTES LES ORGS — ce n'est PAS une
 *    opération payante. L'accès payant se fait à la CONVERSION (voir
 *    `ConvertAmountWithSubscriptionUseCase`).
 *
 * ⚠️ **Append-only strict** — `updated` toujours 0 (trigger DB
 *    `exchange_rates_append_only` rejette UPDATE/DELETE).
 *
 * ⚠️ **Idempotence** — `rates.insert()` fait
 *    `INSERT ... ON CONFLICT DO NOTHING RETURNING ...`. Si `null` →
 *    `skipped++`, sinon `inserted++`. Pas de try/catch sur 23505.
 *
 * ⚠️ **Auto-création des devises** — pour chaque paire retournée par
 *    l'adaptateur (~30 devises pour ECB), on appelle
 *    `sync_ensure_currency(code, name, minor_unit)` (fonction
 *    `SECURITY DEFINER`, migration `0016`). Cette fonction gère
 *    elle-même l'idempotence (`ON CONFLICT DO NOTHING`), insère avec
 *    `is_enabled = false` (l'admin active manuellement), et applique
 *    les gardes (code ISO, minor_unit 0–4, name non vide).
 *
 *    ⚠️ **Le nom est le NOM HUMAIN** (`'Dollar des États-Unis'`),
 *    **pas le code**. Le mapping `CURRENCY_NAMES` couvre ~70 devises
 *    principales. Pour les devises non mappées → fallback
 *    `'Devise ${code}'` + log WARN (admin corrige via UPDATE,
 *    feature V2).
 *
 * ⚠️ **`sync_ensure_currency` — pourquoi une fonction SECURITY
 *    DEFINER ?** — la migration `0011` a fait
 *    `REVOKE INSERT, UPDATE, DELETE ON currencies FROM guc_app`. Le
 *    rôle `guc_app` (utilisé par l'API + worker) n'a donc AUCUN
 *    droit d'écriture direct. La fonction s'exécute avec les
 *    privilèges de son propriétaire (migration user), contourne le
 *    REVOKE pour CETTE opération précise (INSERT only), et reste
 *    inaccessible directement par `guc_app` (GRANT EXECUTE ciblé).
 *
 * ⚠️ **Contrat `providerReference`** — l'adaptateur (`EcbAdapter`)
 *    retourne `{ status: 'confirmed', providerReference:
 *    JSON.stringify(FetchedRate[]) }`. Le use-case parse via
 *    `parseFxPayload()`. Format invalide → échec global.
 *
 * ⚠️ **Audit best-effort** — `reference.exchange_rates_synced`.
 *    Échec d'audit = WARN, n'affecte pas le sync.
 *
 * Dépend de :
 *   - `../exchange-rates/exchange-rates.repository.ts` (`insert`)
 *   - `../currencies/currencies.repository.ts` (`listEnabled`)
 *   - `../exchange-rates/exchange-rates.dto.ts`
 *   - `../../../integrations/route-executor.ts` (`RouteExecutor`)
 *   - `apps/api/src/database/tenant-context.ts` (`TenantContextRunner`)
 *
 * Ressources DB touchées :
 *   - `currencies` (SELECT via `listEnabled` + INSERT via `sync_ensure_currency`)
 *   - `exchange_rates` (INSERT via `rates.insert`)
 *   - `integration_*` (via `RouteExecutor`)
 *   - `audit_events` (INSERT best-effort)
 *
 * Migrations d'origine :
 *   - `0004_reference_data` (seed XAF + EUR→XAF fixe)
 *   - `0011_row_level_security` (REVOKE sur currencies)
 *   - `0014_multicurrency` (ajout XOF, EUR, USD)
 *   - `0015_integration_routing`
 *   - `0016_sync_currency_ensure` (fonction SECURITY DEFINER)
 */

import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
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
 * Devise de référence du système — utilisée pour vérifier la
 * configuration (doit être active) et comme pivot implicite.
 */
const REFERENCE_CURRENCY = 'XAF';

/**
 * Nil UUID — passé à `RouteExecutor.execute()` comme `organizationId`
 * factice. En system mode (`skipSubscriptionCheck: true`), aucune
 * souscription n'est vérifiée, mais le filtre `organization_id IS NULL
 * OR organization_id = $3` reste actif sur les routes → ce UUID ne
 * matchera aucune route org-spécifique, seules les routes plateforme
 * passent.
 */
const SYSTEM_ORGANIZATION_ID = '00000000-0000-0000-0000-000000000000';

/**
 * Capability exécutée via `RouteExecutor` — définie dans
 * `integration_capability_types` (migration `0015`).
 */
const FX_RATES_FETCH_CAPABILITY = 'fx.rates.fetch';

/**
 * Mapping ISO 4217 → nom humain de la devise. Couvre ~70 devises
 * principales (Afrique, Amériques, Europe, Asie, Moyen-Orient).
 *
 * ⚠️ **Volontairement partiel** — pas les 180+ devises ISO 4217.
 *    Les devises non mappées reçoivent `'Devise ${code}'` + un WARN
 *    (l'admin corrige via UPDATE, feature V2).
 */
const CURRENCY_NAMES: Readonly<Record<string, string>> = {
  // Afrique de l'Ouest et Centrale
  XAF: 'Franc CFA (BEAC)',
  XOF: 'Franc CFA (BCEAO)',
  NGN: 'Naira nigérian',
  GHS: 'Cedi ghanéen',
  GMD: 'Dalasi gambien',
  GNF: 'Franc guinéen',
  LRD: 'Dollar libérien',
  SLL: 'Leone sierra-léonais',
  CVE: 'Escudo cap-verdien',
  STN: 'Dobra santoméen',
  // Afrique de l'Est
  KES: 'Shilling kényan',
  TZS: 'Shilling tanzanien',
  UGX: 'Shilling ougandais',
  RWF: 'Franc rwandais',
  BIF: 'Franc burundais',
  ETB: 'Birr éthiopien',
  SOS: 'Shilling somalien',
  DJF: 'Franc djiboutien',
  // Afrique australe
  ZAR: 'Rand sud-africain',
  ZMW: 'Kwacha zambien',
  MWK: 'Kwacha malawite',
  BWP: 'Pula botswanais',
  NAD: 'Dollar namibien',
  MZN: 'Metical mozambicain',
  MGA: 'Ariary malgache',
  MUR: 'Roupie mauricienne',
  // Afrique du Nord
  EGP: 'Livre égyptienne',
  LYD: 'Dinar libyen',
  TND: 'Dinar tunisien',
  DZD: 'Dinar algérien',
  MAD: 'Dirham marocain',
  MRU: 'Ouguiya mauritanien',
  // Amériques
  USD: 'Dollar des États-Unis',
  CAD: 'Dollar canadien',
  MXN: 'Peso mexicain',
  BRL: 'Réal brésilien',
  ARS: 'Peso argentin',
  CLP: 'Peso chilien',
  COP: 'Peso colombien',
  PEN: 'Sol péruvien',
  // Europe
  EUR: 'Euro',
  GBP: 'Livre sterling',
  CHF: 'Franc suisse',
  SEK: 'Couronne suédoise',
  NOK: 'Couronne norvégienne',
  DKK: 'Couronne danoise',
  PLN: 'Zloty polonais',
  CZK: 'Couronne tchèque',
  HUF: 'Forint hongrois',
  RON: 'Leu roumain',
  BGN: 'Lev bulgare',
  TRY: 'Livre turque',
  RUB: 'Rouble russe',
  // Asie / Pacifique
  JPY: 'Yen japonais',
  CNY: 'Yuan chinois',
  HKD: 'Dollar de Hong Kong',
  SGD: 'Dollar singapourien',
  KRW: 'Won sud-coréen',
  INR: 'Roupie indienne',
  PKR: 'Roupie pakistanaise',
  BDT: 'Taka bangladais',
  IDR: 'Roupie indonésienne',
  MYR: 'Ringgit malaisien',
  THB: 'Baht thaïlandais',
  VND: 'Dong vietnamien',
  PHP: 'Peso philippin',
  AUD: 'Dollar australien',
  NZD: 'Dollar néo-zélandais',
  // Moyen-Orient
  AED: 'Dirham des Émirats arabes unis',
  SAR: 'Riyal saoudien',
  QAR: 'Riyal qatari',
  KWD: 'Dinar koweïtien',
  BHD: 'Dinar bahreïni',
  OMR: 'Rial omanais',
  JOD: 'Dinar jordanien',
  ILS: 'Shekel israélien',
};

/**
 * Mapping ISO 4217 partiel — devises à décimales non-standard.
 * Pour toute devise absente → `DEFAULT_MINOR_UNIT` (2).
 */
const MINOR_UNITS_OVERRIDE: Readonly<Record<string, number>> = {
  // 0 décimales
  JPY: 0,
  KRW: 0,
  CLP: 0,
  VND: 0,
  ISK: 0,
  XOF: 0,
  XAF: 0,
  // 3 décimales
  BHD: 3,
  KWD: 3,
  OMR: 3,
  JOD: 3,
  TND: 3,
  LYD: 3,
};

const DEFAULT_MINOR_UNIT = 2;

// ══════════════════════════════════════════════════════════════════════════════
// TYPES INTERNES
// ══════════════════════════════════════════════════════════════════════════════

/** Contrat JSON de `providerReference`. */
interface FxRatePayload {
  base: string;
  quote: string;
  rate: string;
  rateDate: string;
  source: ExchangeRateSource;
  sourceReference: string;
}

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
    private readonly runner: TenantContextRunner,
  ) {}

  /**
   * Synchronise les taux de change pour la date `dto.date` (défaut
   * aujourd'hui UTC).
   *
   * @param dto `{ providers?, date? }`
   * @returns `{ inserted, updated: 0, skipped, errors }`
   *
   * @throws InternalServerErrorException (500) si XAF n'est pas
   *         activée dans `currencies` (config error)
   */
  async execute(dto: SyncExchangeRatesDto): Promise<SyncExchangeRatesResponse> {
    const targetDate = dto.date ?? todayIso();
    const ctx: TenantContext = { userId: null, organizationIds: [] };

    // ── 1. Vérifie XAF activée
    const enabledCurrencies = await this.currencies.listEnabled(ctx);
    if (!enabledCurrencies.some((c) => c.code === REFERENCE_CURRENCY)) {
      throw new InternalServerErrorException({
        type: 'https://guc.cm/errors/internal',
        title: 'Configuration invalide',
        status: 500,
        detail:
          `La devise de référence "${REFERENCE_CURRENCY}" n'est pas ` +
          `activée dans currencies. Vérifier le seed 0004_reference_data.sql.`,
        code: 'reference.xaf_not_enabled',
      });
    }

    const errors: SyncError[] = [];

    // ── 2. RouteExecutor en SYSTEM MODE
    this.logger.log(
      `Sync FX ${targetDate} : appel RouteExecutor (providers=` +
        `${dto.providers?.join(',') ?? 'all'}, system mode)`,
    );

    const execResult = await this.routeExecutor.execute({
      capability: FX_RATES_FETCH_CAPABILITY,
      organizationId: SYSTEM_ORGANIZATION_ID,
      skipSubscriptionCheck: true,
      payload: {
        date: targetDate,
        providers: dto.providers ?? null,
      },
    });

    // ── 3. Échec global
    if (execResult.outcome !== 'confirmed') {
      const provider = lastProviderCode(execResult.attempts);
      const message =
        execResult.outcome === 'fallback'
          ? `Fallback: ${execResult.fallback?.reason ?? 'unknown'}`
          : execResult.outcome === 'failed'
            ? `Failed (${execResult.reason ?? 'unknown'})`
            : `Unexpected outcome: ${execResult.outcome}`;

      this.logger.warn(
        `Sync FX ${targetDate} : échec global (${execResult.outcome}, ` +
          `reason=${execResult.reason ?? 'n/a'})`,
      );

      await this.auditSync({
        targetDate,
        providers: dto.providers,
        inserted: 0,
        skipped: 0,
        errors: [{ provider, pair: '*', message }],
      });

      return {
        inserted: 0,
        updated: 0,
        skipped: 0,
        errors: [{ provider, pair: '*', message }],
      };
    }

    // ── 4. Parse providerReference
    const fetchedRates = parseFxPayload(execResult.providerReference);
    if (fetchedRates === null) {
      const provider = lastProviderCode(execResult.attempts);
      const message = 'Invalid providerReference (expected JSON array)';
      this.logger.error(
        `Sync FX ${targetDate} : ${message} — raw=` +
          `${String(execResult.providerReference).slice(0, 120)}`,
      );
      await this.auditSync({
        targetDate,
        providers: dto.providers,
        inserted: 0,
        skipped: 0,
        errors: [{ provider, pair: '*', message }],
      });
      return {
        inserted: 0,
        updated: 0,
        skipped: 0,
        errors: [{ provider, pair: '*', message }],
      };
    }

    // ── 5. Création automatique des devises (SECURITY DEFINER)
    await this.ensureCurrencies(fetchedRates);

    // ── 6. INSERT de chaque taux (append-only idempotent)
    const provider = lastProviderCode(execResult.attempts);
    let inserted = 0;
    let skipped = 0;

    for (const rate of fetchedRates) {
      try {
        const row = await this.rates.insert({
          baseCurrency: rate.base.toUpperCase(),
          quoteCurrency: rate.quote.toUpperCase(),
          rate: rate.rate,
          rateDate: rate.rateDate,
          source: rate.source,
          sourceReference: rate.sourceReference || `${provider}:auto-sync`,
          recordedBy: null,
        });
        if (row === null) skipped++;
        else inserted++;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        errors.push({
          provider,
          pair: `${rate.base}→${rate.quote}`,
          message,
        });
        this.logger.error(
          `Sync FX ${rate.base}→${rate.quote} ${rate.rateDate} : ${message}`,
        );
      }
    }

    this.logger.log(
      `Sync FX ${targetDate} terminé : inserted=${inserted}, ` +
        `skipped=${skipped}, errors=${errors.length}, ` +
        `provider=${provider}, correlation=${execResult.correlationId}`,
    );

    await this.auditSync({
      targetDate,
      providers: dto.providers,
      inserted,
      skipped,
      errors,
    });

    return { inserted, updated: 0, skipped, errors };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES — devises
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée les devises manquantes via la fonction `sync_ensure_currency`
   * (migration `0016`).
   *
   * ⚠️ **Nom HUMAIN, pas le code** — le `name` inséré est le mapping
   *    `CURRENCY_NAMES[code]` (ex. `'Dollar des États-Unis'`). Pour
   *    les codes non mappés, fallback `'Devise ${code}'` + WARN.
   *
   * ⚠️ **`is_enabled = false`** — la fonction SQL insère avec
   *    `is_enabled = false`. L'admin active explicitement avant usage
   *    dans les écritures.
   *
   * ⚠️ **Idempotent** — la fonction fait `ON CONFLICT DO NOTHING`.
   *    Un second appel ne fait rien (pas d'erreur, pas de doublon).
   *
   * ⚠️ **Errors par devise** — un échec sur un code (race condition,
   *    contrainte CHECK) est loggué mais n'interrompt PAS les autres.
   *    Les taux seront insérés si la devise existait déjà.
   *
   * @param rates Taux parsés (codes ISO 4217 uniquement)
   */
  private async ensureCurrencies(
    rates: readonly FxRatePayload[],
  ): Promise<void> {
    const codes = new Set<string>();
    for (const r of rates) {
      const base = r.base.trim().toUpperCase();
      const quote = r.quote.trim().toUpperCase();
      if (/^[A-Z]{3}$/.test(base)) codes.add(base);
      if (/^[A-Z]{3}$/.test(quote)) codes.add(quote);
    }

    for (const code of codes) {
      try {
        const name = CURRENCY_NAMES[code];
        if (!name) {
          this.logger.warn(
            `Devise inconnue du mapping CURRENCY_NAMES : ${code} — ` +
              `fallback name="Devise ${code}"`,
          );
        }
        const effectiveName = name ?? `Devise ${code}`;
        const minorUnit = MINOR_UNITS_OVERRIDE[code] ?? DEFAULT_MINOR_UNIT;

        await this.runner.run(
          { userId: null, organizationIds: [] },
          async (q) => {
            // La fonction gère elle-même l'idempotence et les gardes.
            await q.query(`SELECT sync_ensure_currency($1, $2, $3)`, [
              code,
              effectiveName,
              minorUnit,
            ]);
          },
        );
      } catch (err) {
        this.logger.warn(
          `ensureCurrencies(${code}) échoué : ${(err as Error).message}`,
        );
      }
    }
  }

  /**
   * Audit best-effort — action `reference.exchange_rates_synced`.
   */
  private async auditSync(input: {
    targetDate: string;
    providers: string[] | undefined;
    inserted: number;
    skipped: number;
    errors: readonly SyncError[];
  }): Promise<void> {
    try {
      await this.runner.run(
        { userId: null, organizationIds: [] },
        async (q) => {
          await q.query(
            `INSERT INTO audit_events
               (actor_type, actor_user_id, organization_id, action,
                object_type, object_id, outcome, reason, correlation_id,
                ip_address, metadata)
             VALUES
               ('system', NULL, NULL, 'reference.exchange_rates_synced',
                NULL, NULL, $1::audit_outcome, $2, NULL, NULL, $3::jsonb)`,
            [
              input.errors.length === 0 ? 'success' : 'failure',
              `Synced ${input.inserted} rates for ${input.targetDate}`,
              JSON.stringify({
                targetDate: input.targetDate,
                providers: input.providers ?? null,
                inserted: input.inserted,
                skipped: input.skipped,
                errors: input.errors,
              }),
            ],
          );
        },
      );
    } catch (err) {
      this.logger.warn(
        `Audit reference.exchange_rates_synced ignoré : ` +
          `${(err as Error).message}`,
      );
    }
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Retourne la date du jour au format ISO `YYYY-MM-DD` (UTC).
 *
 * ⚠️ **UTC volontaire** — le worker tourne à 6h UTC, la date cible
 *    est la date UTC du jour. Un run à 6h UTC = date du jour UTC.
 *    Un rejeu manuel à 23h UTC = même date UTC que le run du matin
 *    (ce qui est correct : on ne crée pas de taux "demain" avant
 *    l'heure).
 */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Retourne le `providerCode` du dernier essai effectué par
 * `RouteExecutor`. `'unknown'` si aucun essai (aucune route
 * configurée pour la capability, ou org n'a pas de souscription).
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
 * comme un tableau de taux FX. Retourne `null` si :
 *   - la chaîne est vide / absente
 *   - le JSON est invalide (pas un tableau)
 *   - un élément ne respecte pas le contrat (6 champs string requis)
 *
 * ⚠️ **Aucune validation sémantique** (rate > 0, rateDate valide,
 *    source enum) — c'est le rôle de l'adapter (`EcbAdapter`) qui
 *    garantit le contrat. Le repo et la DB ont leurs propres CHECK
 *    en défense en profondeur (SQLSTATE 23514 → 409).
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
