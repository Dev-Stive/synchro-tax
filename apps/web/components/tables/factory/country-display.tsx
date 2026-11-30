import { countryCodeToFlagEmoji, getLocalizedCountryName } from '@/lib/utils/country';
import { Globe02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { CountryResponse } from '@workspace/contracts';

/**
 * Rendu partagé d'un code pays — nom résolu + logo/flag + code.
 *
 * **Structure** :
 *   ```
 *   [🚩 / logo]  Cameroun
 *                cm
 *   ```
 *
 * - **Avatar** : logo `country.logoUrl` (img, sans bordure) si présent,
 *   sinon flag emoji (span, sans bordure) — agrandi pour être lisible.
 * - **Nom** : résolu via `Intl.DisplayNames` (fallback `nameFr`/`nameEn`).
 * - **Code** : chip mono discret en dessous (`text-[10px]`).
 * - **Null** : globe + label « Global » (schémas universels comme `iban`).
 *
 * ⚠️ **Aucune bordure** sur l'avatar — la flag emoji est plus lisible
 *    sans `ring`/`border`. Idem pour le logo (`object-contain`, pas de
 *    `rounded-full` bordé).
 */
export function CountryCodeDisplay({
  code,
  countryByCode,
  displayLocale,
  globalLabel,
}: {
  code: string | null;
  countryByCode: Record<string, CountryResponse>;
  displayLocale: string;
  globalLabel: string;
}) {
  // ── Cas global (countryCode = null) ───────────────────────────────
  if (!code) {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
        <HugeiconsIcon icon={Globe02Icon} className="size-3.5 shrink-0" aria-hidden />
        <span>{globalLabel}</span>
      </span>
    );
  }

  const country = countryByCode[code];
  const flag = countryCodeToFlagEmoji(code);
  const fallbackName = country
    ? displayLocale.startsWith('fr')
      ? country.nameFr
      : country.nameEn
    : code;
  const resolvedName = getLocalizedCountryName(code, displayLocale, fallbackName);

  return (
    <div className="flex min-w-0 items-center gap-2">
      {/* Avatar : logo si dispo, sinon flag emoji — SANS bordure */}
      {country?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={country.logoUrl}
          alt=""
          className="size-8 shrink-0 rounded-full object-cover"
          loading="lazy"
        />
      ) : (
        <span
          className="flex size-8 shrink-0 items-center justify-center text-xl leading-none"
          aria-hidden
        >
          {flag}
        </span>
      )}

      {/* Nom + code empilés */}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{resolvedName}</span>
        <code className="text-muted-foreground font-mono text-[10px] leading-none">{code}</code>
      </div>
    </div>
  );
}
