/**
 * Rôle : Format date/datetime par locale et fuseau (Africa/Douala par défaut). Formats relatifs ('il y a 2 min') via Intl.RelativeTimeFormat.
 *
 * À implémenter :
 *   - export function formatDate(date, locale = 'fr-CM', timezone = 'Africa/Douala'): string
 *   - export function formatDateTime(date, locale?, timezone?): string
 *   - export function formatRelative(date, locale?): string
 */
/**
 * Formatage de dates avec fuseaux horaires.
 *
 * - Fuseau par défaut : Africa/Douala (CEMAC)
 * - Locale par défaut : fr-CM
 * - Support des formats relatifs ("il y a 2 min") via Intl.RelativeTimeFormat
 */

const DEFAULT_LOCALE = 'fr-CM';
const DEFAULT_TZ = 'Africa/Douala';

/**
 * Formate une date (YYYY-MM-DD).
 *
 * @param date Date ou chaîne ISO
 * @param locale Locale BCP 47
 * @param timezone Fuseau IANA
 */
export function formatDate(
  date: Date | string,
  locale = DEFAULT_LOCALE,
  timezone = DEFAULT_TZ,
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (!Number.isFinite(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Formate une date + heure.
 */
export function formatDateTime(
  date: Date | string,
  locale = DEFAULT_LOCALE,
  timezone = DEFAULT_TZ,
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (!Number.isFinite(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Formate une date en relatif ("il y a 2 min").
 */
export function formatRelative(date: Date | string, locale = DEFAULT_LOCALE): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (!Number.isFinite(d.getTime())) return '—';
  const diffMs = d.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  const seconds = Math.round(diffMs / 1000);
  if (abs < 60_000) return rtf.format(seconds, 'second');
  const minutes = Math.round(diffMs / 60_000);
  if (abs < 3_600_000) return rtf.format(minutes, 'minute');
  const hours = Math.round(diffMs / 3_600_000);
  if (abs < 86_400_000) return rtf.format(hours, 'hour');
  const days = Math.round(diffMs / 86_400_000);
  if (abs < 30 * 86_400_000) return rtf.format(days, 'day');
  const months = Math.round(diffMs / (30 * 86_400_000));
  return rtf.format(months, 'month');
}
