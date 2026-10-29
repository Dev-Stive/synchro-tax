/**
 * Rôle : Cas d'usage « convertir un montant entre deux devises ».
 *
 * Utilisé partout dans le projet (`invoicing`, `accounting`, `payments`,
 * `tax`) pour convertir une devise étrangère vers la devise de référence
 * d'une organisation (`XAF`) — par exemple, convertir une facture en
 * EUR vers la devise de base d'une organisation camerounaise.
 *
 * ⚠️ **Algorithme en 3 niveaux** :
 *   1. **Same-currency** — `from === to` → retourne `amount` inchangé
 *      (`rate='1'`, `rateSource=null`, `isFixed=true` — pas de
 *      conversion nécessaire, la parité est triviale).
 *   2. **Taux direct** — `findByCurrencyPairAndDate(from, to, date)` →
 *      utilise le taux le plus récent ≤ `date`. Si trouvé, multiplication
 *      directe.
 *   3. **Pivot EUR** — si `(from, to)` absent ET ni `from` ni `to` n'est
 *      EUR, cherche `(from, EUR)` et `(EUR, to)` séparément, puis multiplie
 *      les deux taux. Utile pour les paires USD/GBP etc. sans taux direct
 *      (le pivot EUR est la seule devise internationalement liquide dans
 *      le contexte CEMAC).
 *   4. **Échec** — aucune des 3 étapes n'a produit de taux → **404**
 *      `exchange_rates.not_found` avec la date et les devises dans le
 *      message (l'admin plateforme peut ainsi insérer un taux manquant).
 *
 * ⚠️ **Précision numérique — dette technique documentée** :
 *    Les montants sont `NUMERIC(18,2)` et les taux `NUMERIC(20,10)`.
 *    Le driver `pg` les retourne en `string` (précision préservée). La
 *    multiplication utilise `Number()` — **lossy en edge cases** (au-delà
 *    de 2^53 ≈ 9e15, ce qui n'arrive pas pour des montants XAF réalistes).
 *    Pour des montants > 1e12 XAF ou des taux nécessitant > 15 chiffres
 *    significatifs, migrer vers `decimal.js` ou `bignumber.js` (ajout de
 *    dépendance — hors périmètre Vague 4).
 *
 * ⚠️ **Arrondi selon `minor_unit` cible** :
 *    - XAF (minor_unit=0) → arrondi à l'entier (`65595.70` → `65596`)
 *    - EUR/USD (minor_unit=2) → arrondi au centime (`100.456` → `100.46`)
 *    - BHD/KWD (minor_unit=3) → arrondi au millime
 *    Utilise `Math.round` (arrondi au plus proche, biais classique du
 *    « banker's rounding » non appliqué — pour un usage financier
 *    rigoureux, migrer vers un arrondi `ROUND_HALF_EVEN`).
 *
 * ⚠️ **Date par défaut** — si `dto.date` absent, utilise `today`
 *    (`new Date().toISOString().slice(0, 10)` = UTC). Le repo cherchera
 *    le taux le plus récent ≤ cette date (fallback « dernier taux connu »
 *    si aucun taux exact pour aujourd'hui — comportement attendu pour les
 *    parités fixes et les devises peu échangées).
 *
 * ⚠️ **`rateSource`** — propagé depuis le taux utilisé (`fixed_parity`,
 *    `central_bank`, `provider`, `manual`). En mode pivot, forcé à
 *    `'provider'` (source synthétique — deux taux combinés, aucun ne
 *    décrit précisément le résultat). `isFixed = fromLeg.isFixed AND
 *    toLeg.isFixed` (une parité fixe sur une seule jambe ne suffit pas).
 *
 * Dépend de :
 *   - `../exchange-rates/exchange-rates.repository.ts` (`findByCurrencyPairAndDate`)
 *   - `../currencies/currencies.repository.ts` (`findByCode` — `minor_unit`)
 *   - `../exchange-rates/exchange-rates.dto.ts` (`ConvertAmountDto`,
 *     `ConvertAmountResponse`, `ExchangeRateSource`)
 *   - `apps/api/src/common/decorators/current-context.decorator.ts`
 *     (`RequestContext` — `TenantContext` compatible)
 *
 * Ressources DB touchées :
 *   - `currencies` (SELECT — 2 lookups)
 *   - `exchange_rates` (SELECT — 1 à 3 lookups)
 *
 * Migrations d'origine :
 *   - `0004_reference_data` (seed EUR→XAF)
 *   - `0011_row_level_security`
 */

import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import type { RequestContext } from '../../../common/decorators/current-context.decorator';
import { CurrenciesRepository } from '../currencies/currencies.repository';
import type {
  ConvertAmountDto,
  ConvertAmountResponse,
  ExchangeRateSource,
} from '../exchange-rates/exchange-rates.dto';
import { ExchangeRatesRepository } from '../exchange-rates/exchange-rates.repository';

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Devise pivot pour le calcul en 2 sauts quand aucun taux direct
 * n'existe. L'EUR est la seule devise internationalement liquide dans
 * le contexte CEMAC (parité fixe EUR↔XAF seedée). Le pivot ne sert
 * JAMAIS si `from` ou `to` est déjà EUR (le taux direct aurait déjà
 * été trouvé ou l'absence signifie qu'aucun taux n'existe du tout).
 */
const PIVOT_CURRENCY = 'EUR';

// ══════════════════════════════════════════════════════════════════════════════
// FONCTION PURE — TESTABLE ISOLÉMENT
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Convertit un montant via un taux, avec arrondi selon `minorUnit`.
 *
 * **Fonction pure** — exportée séparément pour testabilité unitaire
 * (indépendante du use-case, du repo, du contexte Nest).
 *
 * ⚠️ **Précision** : utilise `Number()` (IEEE 754 double). Pour des
 *    montants > 2^53 unités minimales (≈ 9e15 centimes), la précision
 *    n'est plus garantie. Migration vers `decimal.js` requise pour un
 *    usage haute précision (hors périmètre Vague 4).
 *
 * ⚠️ **Arrondi** : `Math.round` (arrondi au plus proche, biais positif
 *    sur les .5). Pour un usage strictement financier, migrer vers
 *    `ROUND_HALF_EVEN` (banker's rounding).
 *
 * @param amount     Montant en `string` (NUMERIC(18,2) sérialisé)
 * @param rate       Taux en `string` (NUMERIC(20,10) sérialisé)
 * @param minorUnit  Nombre de décimales de la devise cible (0 pour XAF, 2 pour EUR)
 * @returns Montant converti, arrondi, sérialisé en `string` avec
 *          exactement `minorUnit` décimales
 *
 * @example
 * convertWithRate('100', '655.9570000000', 0) // → '65596'  (XAF, entier)
 * convertWithRate('100', '0.9200000000', 2)   // → '92.00'  (EUR, centimes)
 * convertWithRate('100', '1', 2)              // → '100.00' (same-currency)
 */
export function convertWithRate(
  amount: string,
  rate: string,
  minorUnit: number,
): string {
  const product = Number(amount) * Number(rate);
  const multiplier = Math.pow(10, minorUnit);
  const rounded = Math.round(product * multiplier) / multiplier;
  return rounded.toFixed(minorUnit);
}

// ══════════════════════════════════════════════════════════════════════════════
// USE-CASE
// ══════════════════════════════════════════════════════════════════════════════

@Injectable()
export class ConvertAmountUseCase {
  private readonly logger = new Logger(ConvertAmountUseCase.name);

  constructor(
    private readonly rates: ExchangeRatesRepository,
    private readonly currencies: CurrenciesRepository,
  ) {}

  /**
   * Convertit `dto.amount` de `dto.from` vers `dto.to` à la date
   * `dto.date` (défaut aujourd'hui).
   *
   * @param ctx Contexte tenant (RLS — `organizationId` non requis,
   *            cette opération est plateforme-level)
   * @param dto `{ from, to, amount, date? }` — validé par Zod au controller
   * @returns `{ amount, from, to, rate, rateDate, converted, rateSource, isFixed }`
   *
   * @throws NotFoundException (404) `currencies.not_found` si l'une
   *         des deux devises n'existe pas
   * @throws NotFoundException (404) `exchange_rates.not_found` si aucun
   *         taux n'existe (ni direct, ni via pivot)
   */
  async execute(
    ctx: RequestContext,
    dto: ConvertAmountDto,
  ): Promise<ConvertAmountResponse> {
    // ── 1. Same-currency short-circuit ────────────────────────────────
    //    Aucune DB lookup nécessaire — la parité est triviale.
    if (dto.from === dto.to) {
      // On valide quand même que la devise existe (défense en profondeur
      // — un client qui passe `XXX→XXX` doit échouer, pas silencieusement
      // réussir).
      const currency = await this.currencies.findByCode(ctx, dto.from);
      if (!currency) {
        throw new NotFoundException({
          type: 'https://guc.cm/errors/not-found',
          title: 'Devise introuvable',
          status: 404,
          detail: `La devise "${dto.from}" n'existe pas.`,
          code: 'currencies.not_found',
        });
      }
      return {
        amount: dto.amount,
        from: dto.from,
        to: dto.to,
        rate: '1',
        rateDate: dto.date ?? todayIso(),
        converted: convertWithRate(String(dto.amount), '1', currency.minorUnit),
        rateSource: null,
        isFixed: true,
      };
    }

    // ── 2. Validation des deux devises ────────────────────────────────
    const [fromCur, toCur] = await Promise.all([
      this.currencies.findByCode(ctx, dto.from),
      this.currencies.findByCode(ctx, dto.to),
    ]);
    if (!fromCur) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Devise source introuvable',
        status: 404,
        detail: `La devise source "${dto.from}" n'existe pas.`,
        code: 'currencies.not_found',
      });
    }
    if (!toCur) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Devise cible introuvable',
        status: 404,
        detail: `La devise cible "${dto.to}" n'existe pas.`,
        code: 'currencies.not_found',
      });
    }

    // ── 3. Date cible ─────────────────────────────────────────────────
    const targetDate = dto.date ?? todayIso();

    // ── 4. Tentative directe ──────────────────────────────────────────
    const direct = await this.rates.findByCurrencyPairAndDate(
      ctx,
      dto.from,
      dto.to,
      targetDate,
    );

    if (direct) {
      const converted = convertWithRate(
        String(dto.amount),
        direct.rate,
        toCur.minorUnit,
      );
      this.logger.log(
        `Conversion directe ${dto.from}→${dto.to} : ${dto.amount} × ${direct.rate} = ${converted} (${targetDate})`,
      );
      return {
        amount: dto.amount,
        from: dto.from,
        to: dto.to,
        rate: direct.rate,
        rateDate: direct.rateDate,
        converted,
        rateSource: direct.source,
        isFixed: direct.isFixed,
      };
    }

    // ── 5. Pivot EUR ──────────────────────────────────────────────────
    //    Refus si l'une des devises EST déjà EUR — le direct aurait
    //    forcément matché, donc l'absence signifie qu'aucun taux EUR→X
    //    n'existe du tout.
    if (dto.from === PIVOT_CURRENCY || dto.to === PIVOT_CURRENCY) {
      throw this.rateNotFound(dto.from, dto.to, targetDate);
    }

    const [fromToPivot, pivotToTo] = await Promise.all([
      this.rates.findByCurrencyPairAndDate(
        ctx,
        dto.from,
        PIVOT_CURRENCY,
        targetDate,
      ),
      this.rates.findByCurrencyPairAndDate(
        ctx,
        PIVOT_CURRENCY,
        dto.to,
        targetDate,
      ),
    ]);

    if (!fromToPivot || !pivotToTo) {
      const missing: string[] = [];
      if (!fromToPivot) missing.push(`${dto.from}→${PIVOT_CURRENCY}`);
      if (!pivotToTo) missing.push(`${PIVOT_CURRENCY}→${dto.to}`);
      this.logger.warn(
        `Conversion ${dto.from}→${dto.to} impossible : taux direct absent + pivot incomplet (manquant: ${missing.join(', ')})`,
      );
      throw this.rateNotFound(dto.from, dto.to, targetDate);
    }

    // Multiplication des deux taux. On conserve 10 décimales (même
    // précision que la colonne NUMERIC(20,10)).
    const compositeRate = (
      Number(fromToPivot.rate) * Number(pivotToTo.rate)
    ).toFixed(10);

    // La date effective = la plus restrictive (la plus ancienne des
    // deux) — un des deux taux peut être plus récent, mais la conversion
    // composite n'est valide qu'à la date du plus ancien.
    const effectiveDate =
      fromToPivot.rateDate < pivotToTo.rateDate
        ? fromToPivot.rateDate
        : pivotToTo.rateDate;

    const converted = convertWithRate(
      String(dto.amount),
      compositeRate,
      toCur.minorUnit,
    );

    this.logger.log(
      `Conversion pivot ${dto.from}→${PIVOT_CURRENCY}→${dto.to} : ${dto.amount} × ${fromToPivot.rate} × ${pivotToTo.rate} = ${converted} (${effectiveDate})`,
    );

    return {
      amount: dto.amount,
      from: dto.from,
      to: dto.to,
      rate: compositeRate,
      rateDate: effectiveDate,
      converted,
      // Source synthétique — deux taux combinés, aucun ne décrit
      // précisément le résultat. On force 'provider'.
      rateSource: 'provider' as ExchangeRateSource,
      // isFixed = true seulement si les DEUX jambes sont des parités
      // fixes (une seule ne suffit pas).
      isFixed: fromToPivot.isFixed && pivotToTo.isFixed,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Construit l'exception 404 standardisée pour un taux introuvable.
   * Centralisé pour ne pas dupliquer le format ProblemDetails.
   */
  private rateNotFound(
    from: string,
    to: string,
    date: string,
  ): NotFoundException {
    return new NotFoundException({
      type: 'https://guc.cm/errors/not-found',
      title: 'Taux de change introuvable',
      status: 404,
      detail:
        `Aucun taux de change trouvé pour ${from} → ${to} à la date ${date} ` +
        `(ni direct, ni via pivot EUR). Un administrateur plateforme doit ` +
        `insérer un taux via le worker de synchronisation ou manuellement.`,
      code: 'exchange_rates.not_found',
    });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════════════════════

/** Retourne la date du jour au format ISO (YYYY-MM-DD, UTC). */
function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
