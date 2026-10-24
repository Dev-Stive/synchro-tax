/**
 * Rôle : Manipulation de montants en chaînes décimales (NUMERIC PostgreSQL)
 * — JAMAIS de float (`parseFloat`, `Number()`). Basé sur `decimal.js-light`
 * (arithmétique décimale exacte, ~13 Ko, sans dépendance).
 *
 * Dépend de :
 *   - decimal.js-light
 *
 * Ressources DB touchées : AUCUNE (module pur, sans accès SQL).
 *
 * Périmètre — échelles alignées sur les colonnes `numeric(p,s)` :
 *   - `SCALE.MONEY`    = 2  → `numeric(18,2)` (montants, totaux, taxes)
 *   - `SCALE.QUANTITY` = 4  → `numeric(18,4)` (quantités, prix unitaires)
 *   - `SCALE.PERCENT`  = 4  → `numeric(7,4)`  (taux de taxe, remises)
 *   - `SCALE.RATE`     = 10 → `numeric(20,10)` (taux de change)
 *
 * ⚠️ Décimales d'AFFICHAGE par devise :
 *   `currencies.minor_unit` (migration 0003, `CHECK 0..4`) est la SEULE
 *   source de vérité. Ce module ne code AUCUNE devise en dur (XAF = 0,
 *   EUR = 2, etc.) : l'appelant fait `round(amount, currency.minor_unit)`
 *   pour l'affichage, `round(amount, SCALE.MONEY)` pour le stockage.
 *
 * Règles d'arrondi :
 *   - Toujours `ROUND_HALF_UP` (règle fiscale par défaut, D-019 ouverte).
 *   - `add`, `subtract`, `multiply` : résultat EXACT, sans arrondi
 *     implicite. L'appelant applique `round(result, scale)` au stockage.
 *   - `divide`, `toBase`, `percentOf`, `round` : échelle explicite
 *     obligatoire, arrondi HALF_UP appliqué.
 *
 * Migrations d'origine :
 *   - 0003_organizations_access (currencies.minor_unit)
 *   - 0004_accounting (accounting_entries.amount, invoices.total, …)
 */

import Decimal from 'decimal.js-light';

/**
 * Échelles (nombre de décimales) alignées sur les colonnes PostgreSQL.
 *
 * Utiliser ces constantes plutôt que des littéraux `2`, `4`, `10` :
 * une évolution de schéma se propage alors à toute la codebase sans
 * risque d'oubli.
 */
export const SCALE = {
  /** `numeric(18,2)` — montants monétaires, totaux, taxes, soldes. */
  MONEY: 2,
  /** `numeric(18,4)` — quantités, prix unitaires. */
  QUANTITY: 4,
  /** `numeric(7,4)` — taux de taxe, remises (en pourcentage 0..100). */
  PERCENT: 4,
  /** `numeric(20,10)` — taux de change. */
  RATE: 10,
} as const;

/**
 * Convertit une chaîne en `Decimal` après validation du format.
 *
 * Vérifie que l'entrée est une chaîne non vide et que la conversion
 * produit un nombre fini (rejette `NaN`, `Infinity`, `"abc"`, `""`).
 *
 * Cette validation est une **défense en profondeur** : les DTO sont déjà
 * validés par Zod, mais les valeurs construites dynamiquement en code
 * (concaténation, lecture DB partielle, calcul intermédiaire) peuvent
 * être invalides. Mieux vaut un `Error` explicite qu'un résultat silencieux
 * et faux.
 *
 * @internal
 * @param value Chaîne à convertir
 * @param field Nom du champ pour le message d'erreur
 * @returns L'instance `Decimal` validée
 * @throws Error si `value` n'est pas une chaîne décimale valide
 */
function toDecimal(value: string, field = 'value'): Decimal {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(
      `[money] "${field}" doit être une chaîne décimale non vide ` +
        `(reçu : ${JSON.stringify(value)}).`,
    );
  }
  let d: Decimal;
  try {
    d = new Decimal(value);
  } catch (cause) {
    throw new Error(
      `[money] "${field}" n'est pas un décimal valide : ` +
        `${(cause as Error).message}`,
    );
  }
  return d;
}

/**
 * Addition décimale exacte.
 *
 * Retourne la valeur **sans arrondi**. Pour un montant monétaire, entourer
 * avec `round(…, SCALE.MONEY)` avant stockage ou affichage.
 *
 * @param a Premier opérande (chaîne décimale)
 * @param b Second opérande (chaîne décimale)
 * @returns Somme exacte sous forme de chaîne
 * @throws Error si `a` ou `b` est invalide
 *
 * @example
 * add('10.50', '0.50')                 // => '11'
 * round(add('10.50', '0.50'), SCALE.MONEY) // => '11.00'
 */
export function add(a: string, b: string): string {
  return toDecimal(a, 'a').plus(toDecimal(b, 'b')).toString();
}

/**
 * Soustraction décimale exacte.
 *
 * Retourne la valeur **sans arrondi**. Peut être négative (ex. pour un
 * solde créditeur > débiteur sur `journal_lines`).
 *
 * @param a Premier opérande
 * @param b Second opérande (soustrait de `a`)
 * @returns Différence exacte sous forme de chaîne
 * @throws Error si `a` ou `b` est invalide
 *
 * @example
 * subtract('100', '30.5')                    // => '69.5'
 * round(subtract('100', '30.5'), SCALE.MONEY) // => '69.50'
 */
export function subtract(a: string, b: string): string {
  return toDecimal(a, 'a').minus(toDecimal(b, 'b')).toString();
}

/**
 * Multiplication décimale exacte.
 *
 * Retourne la valeur **sans arrondi**. Utilisée pour `quantity * unit_price`
 * (`SCALE.QUANTITY` × `SCALE.QUANTITY` → arrondir à `SCALE.MONEY` pour
 * `invoice_lines.line_net`).
 *
 * @param a Premier facteur
 * @param b Second facteur
 * @returns Produit exact sous forme de chaîne
 * @throws Error si `a` ou `b` est invalide
 *
 * @example
 * multiply('3', '12.50')                        // => '37.5'
 * round(multiply('3', '12.50'), SCALE.MONEY)    // => '37.50'
 */
export function multiply(a: string, b: string): string {
  return toDecimal(a, 'a').times(toDecimal(b, 'b')).toString();
}

/**
 * Division décimale avec échelle et arrondi HALF_UP.
 *
 * Échoue explicitement si le diviseur est zéro (pas de `Infinity`).
 * Utilisée pour les conversions FX inverse, la répartition de montants,
 * etc.
 *
 * @param a Dividende
 * @param b Diviseur (doit être non nul)
 * @param scale Nombre de décimales du résultat (`SCALE.MONEY`, …)
 * @returns Quotient arrondi à `scale` décimales
 * @throws Error si `a`/`b` invalide, si `scale` n'est pas un entier ≥ 0,
 *         ou si `b` est zéro
 *
 * @example
 * divide('100', '3', SCALE.MONEY) // => '33.33'
 */
export function divide(a: string, b: string, scale: number): string {
  if (!Number.isInteger(scale) || scale < 0) {
    throw new Error(
      `[money] "scale" doit être un entier >= 0 (reçu : ${scale}).`,
    );
  }
  const divisor = toDecimal(b, 'b');
  if (divisor.isZero()) {
    throw new Error('[money] division par zéro interdite.');
  }
  return toDecimal(a, 'a')
    .div(divisor)
    .toDecimalPlaces(scale, Decimal.ROUND_HALF_UP)
    .toFixed(scale);
}

/**
 * Compare deux montants.
 *
 * @param a Premier montant
 * @param b Second montant
 * @returns `-1` si `a < b`, `0` si égal, `1` si `a > b`
 * @throws Error si `a` ou `b` est invalide
 *
 * @example
 * compare('10', '10.00')  // => 0
 * compare('10', '9.99')   // => 1
 * compare('10', '10.01')  // => -1
 */
export function compare(a: string, b: string): -1 | 0 | 1 {
  const r = toDecimal(a, 'a').cmp(toDecimal(b, 'b'));
  if (r < 0) return -1;
  if (r > 0) return 1;
  return 0;
}

/**
 * Arrondit un montant au nombre de décimales demandé (HALF_UP).
 *
 * Pour un montant monétaire : `round(value, SCALE.MONEY)`.
 * Pour un affichage par devise : `round(value, currencies.minor_unit)`
 * (récupéré de la table, jamais codé en dur).
 *
 * @param value Montant en chaîne
 * @param decimals Nombre de décimales (entier ≥ 0)
 * @returns Montant arrondi et **padded** à `decimals` décimales
 * @throws Error si `value` invalide ou `decimals` n'est pas un entier ≥ 0
 *
 * @example
 * round('11', SCALE.MONEY)  // => '11.00'
 * round('11.005', 2)        // => '11.01' (HALF_UP)
 * round('11.004', 2)        // => '11.00'
 */
export function round(value: string, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new Error(
      `[money] "decimals" doit être un entier >= 0 (reçu : ${decimals}).`,
    );
  }
  return toDecimal(value, 'value')
    .toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP)
    .toFixed(decimals);
}

/**
 * Convertit un montant dans la devise de référence de l'organisation.
 *
 * Convention (cohérente avec `accounting_entries.exchange_rate`) :
 *   `amount_base = amount * rate`
 *
 * où `rate` exprime « combien d'unités de base vaut **une** unité de la
 * devise du montant ». Le caller fournit le `rate` dans ce sens — pour
 * utiliser `exchange_rates.rate` (défini comme « 1 base = rate quote »),
 * l'inverser d'abord : `rate = 1 / exchange_rates.rate`.
 *
 * @param amount Montant dans la devise d'origine
 * @param rate   Taux « base par unité de la devise du montant » (> 0)
 * @param decimals Échelle cible (`SCALE.MONEY` typiquement)
 * @returns Montant dans la devise de référence
 * @throws Error si `amount`/`rate` invalide, `rate <= 0`, ou `decimals` invalide
 *
 * @example
 * // 100 USD, 1 USD = 650 XAF → 65 000 XAF
 * toBase('100', '650', SCALE.MONEY) // => '65000.00'
 */
export function toBase(amount: string, rate: string, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0) {
    throw new Error(
      `[money] "decimals" doit être un entier >= 0 (reçu : ${decimals}).`,
    );
  }
  const r = toDecimal(rate, 'rate');
  if (!r.isPositive()) {
    throw new Error(
      `[money] "rate" doit être strictement positif (reçu : ${rate}).`,
    );
  }
  return toDecimal(amount, 'amount')
    .times(r)
    .toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP)
    .toFixed(decimals);
}

/**
 * Calcule un pourcentage d'un montant : `amount * (percent / 100)`.
 *
 * Utilisé pour les taxes (`invoice_lines.tax_rate_percent`,
 * `catalog_items.default_tax_rate_percent`) et les remises.
 *
 * @param amount  Montant de base (ex. `line_net`)
 * @param percent Taux en pourcentage (ex. `18` pour 18 %) — `numeric(7,4)`
 * @param scale   Échelle du résultat (`SCALE.MONEY` pour un montant)
 * @returns Montant du pourcentage, arrondi HALF_UP à `scale` décimales
 * @throws Error si un argument est invalide ou `scale < 0`
 *
 * @example
 * percentOf('1000.00', '18', SCALE.MONEY) // => '180.00'
 * percentOf('1000.00', '19.25', SCALE.MONEY) // => '192.50'
 */
export function percentOf(
  amount: string,
  percent: string,
  scale: number,
): string {
  if (!Number.isInteger(scale) || scale < 0) {
    throw new Error(
      `[money] "scale" doit être un entier >= 0 (reçu : ${scale}).`,
    );
  }
  return toDecimal(amount, 'amount')
    .times(toDecimal(percent, 'percent'))
    .div(100)
    .toDecimalPlaces(scale, Decimal.ROUND_HALF_UP)
    .toFixed(scale);
}

/**
 * Somme une liste de montants.
 *
 * Retourne la valeur **exacte** (pas d'arrondi). Utile pour agréger
 * `invoice_lines` → `subtotal`, ou des paiements.
 *
 * @param values Tableau de chaînes décimales (vide autorisé → `'0'`)
 * @returns Somme exacte sous forme de chaîne
 * @throws Error si un élément est invalide
 *
 * @example
 * sum(['10.50', '20.25', '5'])              // => '35.75'
 * round(sum(['10.50', '20.25', '5']), SCALE.MONEY) // => '35.75'
 */
export function sum(values: readonly string[]): string {
  if (values.length === 0) return '0';
  return values.reduce((acc, v) => add(acc, v), '0');
}

/**
 * Vérifie qu'un montant est nul.
 *
 * `'0'`, `'0.00'`, `'-0'` sont tous considérés nuls. Utilisé pour la
 * validation d'équilibre des `journal_lines` (débit = crédit).
 *
 * @param value Montant à vérifier
 * @returns `true` si le montant vaut exactement zéro
 * @throws Error si `value` est invalide
 *
 * @example
 * isZero(subtract('100', '100'))    // => true
 * isZero(subtract('100', '100.01')) // => false
 */
export function isZero(value: string): boolean {
  return toDecimal(value, 'value').isZero();
}

/**
 * Vérifie qu'un montant est strictement positif (> 0).
 *
 * Utilisé pour valider `amount > 0` (contrainte `accounting_entries_amount_check`,
 * `invoice_payments_amount_check`, etc.).
 *
 * @param value Montant à vérifier
 * @returns `true` si le montant est > 0
 * @throws Error si `value` est invalide
 */
export function isPositive(value: string): boolean {
  return toDecimal(value, 'value').isPositive();
}

/**
 * Vérifie qu'un montant est strictement négatif (< 0).
 *
 * Utilisé pour détecter un déséquilibre de solde (crédit > débit).
 *
 * @param value Montant à vérifier
 * @returns `true` si le montant est < 0
 * @throws Error si `value` est invalide
 */
export function isNegative(value: string): boolean {
  return toDecimal(value, 'value').isNegative();
}
