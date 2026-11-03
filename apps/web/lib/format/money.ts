/**
 * Rôle : **Formatage monétaire** — montants NUMERIC PostgreSQL (`string`)
 * vers leur représentation localisée (symbole + grouping + décimales
 * correctes par devise).
 *
 * 2 exports :
 *
 *   1. **`formatMoney(amount, currency?, locale?)`** — montant complet
 *      avec symbole : `'1234.56'` + XAF → `'1 235 FCFA'`.
 *   2. **`formatMoneyCompact(amount, currency?, locale?)`** — montant
 *      compact pour les KPI : `'1234567'` + XAF → `'1,2 M FCFA'`.
 *
 * ⚠️ **`Number(amount)` — acceptable pour le DISPLAY, jamais pour
 *    l'arithmétique** — les montants GUC sont < `Number.MAX_SAFE_INTEGER`
 *    (9 quadrillion FCFA ≈ 13 trillion €), donc pas de perte de
 *    précision à l'affichage. **Pour l'arithmétique** (somme, TVA,
 *    conversion FX), utiliser `BigInt` ou une bibliothèque décimale
 *    (`decimal.js`) — JAMAIS `Number() +`, qui introduit des erreurs
 *    d'arrondi (`0.1 + 0.2 = 0.30000000000000004`).
 *
 *    La mention « JAMAIS de Number() sur un montant string » du stub
 *    initial désignait **l'arithmétique**, pas le display. Cette
 *    version conserve `Number()` pour le formatage, avec garde-fou
 *    sur les valeurs non-finies.
 *
 * ⚠️ **Décimales par devise** — lues depuis `SUPPORTED_CURRENCIES`
 *    (`minorUnit`) : XAF/XOF → 0, EUR/USD → 2. Source de vérité
 *    unique : `apps/web/lib/constants/config.ts`.
 *
 * ⚠️ **`formatMoneyPlain` supprimé** — dupliquait `formatNumber` de
 *    `./number`. Utiliser `formatNumber` directement pour un montant
 *    sans symbole de devise.
 *
 * ⚠️ **`CurrencyCode` typé** — `'XAF' | 'XOF' | 'EUR' | 'USD'`. Refus
 *    au compile-time d'une devise inconnue. Si le backend ajoute une
 *    devise, `SUPPORTED_CURRENCIES` + `CurrencyCode` (dans config.ts)
 *    doivent être mis à jour ensemble.
 *
 * Dépend de :
 *   - `@/i18n/routing` (`routing`, `Locale`)
 *   - `@/lib/constants/config` (`CurrencyCode`, `DEFAULT_CURRENCY`,
 *     `SUPPORTED_CURRENCIES`)
 *   - `./number` (`formatNumber`, `formatCompact`)
 *
 * Utilisé par :
 *   - `components/__/money-display.tsx` — affichage standard
 *   - `components/__/metric-card.tsx` — `formatMoneyCompact` pour KPI
 *   - `features/__/tables/*.tsx` — colonnes de montants
 *   - `features/__/pdf/*.tsx` — factures, reçus (via `formatMoney`)
 *
 * Migrations d'origine : aucune (formatage frontend — les PKs/montants
 * viennent de `accounting_entries.amount`, `invoices.total`, etc.).
 */

import { routing, type Locale } from '@/i18n/routing';
import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES, type CurrencyCode } from '@/lib/constants/config';

import { formatCompact, formatNumber } from './number';

// ════════════════════════════════════════════════════════════════════════════
// INTERNE
// ════════════════════════════════════════════════════════════════════════════

/**
 * Map dérivé `CurrencyCode → minorUnit`, calculé UNE FOIS au chargement
 * du module depuis `SUPPORTED_CURRENCIES`.
 *
 * ⚠️ **Source unique de vérité** — config.ts. Si une devise est
 *    ajoutée à `SUPPORTED_CURRENCIES`, son `minorUnit` est
 *    automatiquement pris en compte.
 */
const MINOR_UNIT_BY_CURRENCY: Record<CurrencyCode, number> = SUPPORTED_CURRENCIES.reduce(
  (acc, c) => ({ ...acc, [c.code]: c.minorUnit }),
  {} as Record<CurrencyCode, number>,
);

/**
 * Parse une chaîne NUMERIC en `number`, avec garde-fou `NaN/Infinity`.
 * Retourne `null` si la chaîne est vide ou non numérique.
 */
function parseAmount(amount: string): number | null {
  if (!amount || amount.trim() === '') return null;
  const n = Number(amount);
  return Number.isFinite(n) ? n : null;
}

// ════════════════════════════════════════════════════════════════════════════
// FORMAT MONTANT COMPLET
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formate un montant NUMERIC PostgreSQL en chaîne localisée avec
 * symbole de devise.
 *
 * ⚠️ **Arrondi au `minorUnit` de la devise** — XAF/XOF → 0 décimale
 *    (`1234.56` → `1 235 FCFA`), EUR/USD → 2 décimales
 *    (`1234.567` → `1 234,57 €`). Le symbole est placé selon la
 *    locale (`1 235 FCFA` en fr, `FCFA 1,235` en en — géré par `Intl`).
 *
 * ⚠️ **`amount` vide / NaN / Infinity** → `'—'` (em-dash Unicode).
 *    Les `undefined`/`null` doivent être gérés par le caller AVANT
 *    l'appel (le typage l'impose : `amount: string`).
 *
 * @param amount - Montant au format NUMERIC PostgreSQL (`'1234.56'`).
 * @param currency - Code ISO 4217. Défaut : `DEFAULT_CURRENCY` (XAF).
 * @param locale - Locale d'affichage. Défaut : `routing.defaultLocale`.
 * @returns Montant formaté (ex. `'1 235 FCFA'`) ou `'—'` si invalide.
 *
 * @example
 *   formatMoney('12500.00', 'XAF', 'fr')  // '12 500 FCFA'
 *   formatMoney('1234.56', 'EUR', 'fr')   // '1 234,56 €'
 *   formatMoney('', 'XAF', 'fr')          // '—'
 *   formatMoney('abc', 'XAF', 'fr')       // '—'
 */
export function formatMoney(
  amount: string,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  locale: Locale = routing.defaultLocale,
): string {
  const value = parseAmount(amount);
  if (value === null) return '—';

  const minorUnit = MINOR_UNIT_BY_CURRENCY[currency] ?? 2;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: minorUnit,
    maximumFractionDigits: minorUnit,
    useGrouping: true,
  }).format(value);
}

// ════════════════════════════════════════════════════════════════════════════
// FORMAT COMPACT (KPI)
// ════════════════════════════════════════════════════════════════════════════

/**
 * Formate un montant en forme compacte pour les KPI (`1,2 M FCFA`).
 *
 * ⚠️ **PAS pour les valeurs exactes** — un utilisateur qui consulte
 *    une facture ou un reçu DOIT voir la valeur exacte (`formatMoney`).
 *    `formatMoneyCompact` est réservé aux métriques de dashboard
 *    (MRR, total facturé sur 30j, etc.).
 *
 * @param amount - Montant NUMERIC PostgreSQL.
 * @param currency - Code ISO 4217. Défaut : XAF.
 * @param locale - Locale d'affichage. Défaut : `routing.defaultLocale`.
 * @returns Montant compact avec symbole (`'1,2 M FCFA'`) ou `'—'`.
 *
 * @example
 *   formatMoneyCompact('1234', 'XAF', 'fr')     // '1,2 k FCFA'
 *   formatMoneyCompact('1234567', 'XAF', 'fr')  // '1,2 M FCFA'
 */
export function formatMoneyCompact(
  amount: string,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  locale: Locale = routing.defaultLocale,
): string {
  const value = parseAmount(amount);
  if (value === null) return '—';

  const compact = formatCompact(value, locale);

  // ⚠️ `Intl.NumberFormat` avec `notation: 'compact'` + `style: 'currency'`
  //    produit `'1,2 M FCFA'` en une seule passe — plus fiable que
  //    concaténer manuellement (gère l'ordre symbole/devise par locale).
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}
