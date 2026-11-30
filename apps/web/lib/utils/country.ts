/**
 * Rôle : Utilitaires purs liés aux codes pays ISO 3166-1 alpha-2.
 *
 * Dépend de : aucune dépendance runtime.
 *
 * Utilisé par :
 *   - `components/form/phone-input.tsx` (drapeau des pays chargés depuis
 *     le référentiel backend)
 *
 * Migrations d’origine : aucune (conversion de code ISO en emoji).
 */

/**
 * Convertit un code pays ISO alpha-2 en drapeau emoji, sans table de
 * correspondance pays/drapeau à maintenir.
 *
 * @param countryCode Code pays de deux lettres ASCII (ex. `CM`, `FR`).
 * @returns Drapeau régional correspondant, ou drapeau blanc si le code est invalide.
 *
 * @example
 *   ```ts
 *   countryCodeToFlagEmoji('CM'); // '🇨🇲'
 *   countryCodeToFlagEmoji('fr'); // '🇫🇷'
 *   countryCodeToFlagEmoji('???'); // '🏳️'
 *   ```
 */
export function countryCodeToFlagEmoji(countryCode: string): string {
  const normalized = countryCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) return '🏳️';

  return Array.from(normalized, (letter) =>
    String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 0x41),
  ).join('');
}

/**
 * Renvoie le nom d’un pays dans la locale active, avec le libellé API comme
 * solution de repli quand `Intl.DisplayNames` ne reconnaît pas le code.
 */
export function getLocalizedCountryName(
  countryCode: string,
  locale: string,
  fallback: string,
): string {
  const localizedName = new Intl.DisplayNames([locale], { type: 'region' }).of(countryCode);
  return localizedName && localizedName !== countryCode ? localizedName : fallback;
}
