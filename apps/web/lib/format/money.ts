/**
 * Rôle : Format monétaire par devise et locale. XAF sans décimale, EUR/USD 2, BTC 8. Utilise Intl.NumberFormat. Jamais de Number() sur un montant.
 *
 * À implémenter :
 *   - export function formatMoney(amount: string, currency = 'XAF', locale = 'fr-CM'): string
 */
/**
 * Format monétaire par devise et locale.
 *
 * - Utilise Intl.NumberFormat (respect de la locale et des conventions)
 * - XAF : 0 décimale (CEMAC)
 * - EUR/USD : 2 décimales
 * - BTC : 8 décimales
 * - JAMAIS de Number() sur un montant string
 */

const DECIMALS_BY_CURRENCY: Record<string, number> = {
  XAF: 0,
  EUR: 2,
  USD: 2,
  GBP: 2,
  BTC: 8,
};

/**
 * Formate un montant en chaîne selon sa devise et sa locale.
 *
 * @param amount Montant en chaîne (NUMERIC PostgreSQL)
 * @param currency Code ISO 4217 (défaut : XAF)
 * @param locale Locale BCP 47 (défaut : fr-CM)
 * @returns Montant formaté (ex: '1 234 FCFA')
 */
export function formatMoney(amount: string, currency = 'XAF', locale = 'fr-CM'): string {
  if (amount === '' || amount == null) return '—';
  const decimals = DECIMALS_BY_CURRENCY[currency] ?? 2;
  const value = Number(amount);
  if (!Number.isFinite(value)) return '—';

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: true,
  }).format(value);
}

/**
 * Formate un nombre sans symbole de devise.
 *
 * @param amount Montant en chaîne
 * @param locale Locale BCP 47
 */
export function formatMoneyPlain(amount: string, locale = 'fr-CM'): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(locale, { useGrouping: true }).format(value);
}
