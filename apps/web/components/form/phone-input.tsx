/**
 * Rôle : Saisie téléphone au format E.164 avec **sélecteur de pays
 * (Popover + recherche + drapeaux emoji)** alimenté par **REST
 * Countries API** (aucune liste hardcodée). L'indicatif sélectionné
 * est préfixé au numéro local.
 *
 * ⚠️ **Source des pays** — `fetchCountries()` de
 *    `lib/data/reference-data.ts` (REST Countries, cache module-level).
 *    Le Popover affiche : drapeau emoji + nom + indicatif. Recherche
 *    instantanée via `CommandInput` (filtre côté client, pas de
 *    requête réseau).
 *
 * ⚠️ **Format E.164** — `onChange` retourne la valeur COMPLÈTE
 *    (`+237655000000`). Le caller la stocke directement dans
 *    `phoneE164` du body. Le préfixe pays est TOUJOURS inclus.
 *
 * ⚠️ **Layout à 3 zones** :
 *      `[🇨🇲 +237 ▾]  [numéro local]  [📱]`
 *    - **Début** — sélecteur pays (drapeau + indicatif + chevron).
 *      Ouvre le Popover de recherche.
 *    - **Milieu** — input tel (`inputMode="numeric"`).
 *    - **Fin** — icône téléphone **décorative** (repère visuel
 *      d'accessibilité, pas interactive). `aria-hidden` — le label
 *      du form associé via `<FormField>` suffit.
 *
 * ⚠️ **`defaultCountry` (défaut `CM`)** — détermine l'indicatif
 *    initial (`+237`). Si `value` est vide, le trigger affiche le
 *    drapeau + indicatif du pays actif (qui est `defaultCountry` au
 *    premier render, puis le dernier pays choisi par l'utilisateur).
 *
 * ⚠️ **Sélection pays sans chiffre — ÉTAT INTERNE** — quand
 *    l'utilisateur choisit un pays AVANT d'avoir tapé de chiffres,
 *    `onChange('')` ne suffit pas : le parent garde `value=''` et
 *    `activeCountry` retomberait sur `defaultCountry`. On maintient
 *    donc `selectedIso2` en **state local** comme source de vérité
 *    pour le drapeau quand `value` est vide. Une fois que
 *    l'utilisateur tape, `handleLocalChange` utilise
 *    `activeCountry.dialCode` (= `selectedIso2`) pour préfixer.
 *
 * ⚠️ **Sync `selectedIso2` ← `value`** — un `useEffect` synchronise
 *    `selectedIso2` quand `value` est mis à jour EXTERNELLEMENT
 *    (pré-remplissage depuis l'API, autofill). Évite que le drapeau
 *    reste bloqué sur le dernier pays manuellement choisi.
 *
 * ⚠️ **Pas de state interne sur `value`** — composant contrôlé. Le
 *    caller gère `phoneE164`. Seuls `selectedIso2` (drapeau) et
 *    `open` (popover) sont internes.
 *
 * Dépend de :
 *   - `@workspace/ui/components/input-group` (`InputGroup`,
 *     `InputGroupInput`, `InputGroupAddon`, `InputGroupButton`)
 *   - `@workspace/ui/components/popover` + `command` + `scroll-area`
 *   - `@hugeicons/react` + `@hugeicons/core-free-icons`
 *     (`ChevronDownIcon`, `SmartPhone01Icon`)
 *   - `lib/data/reference-data.ts` (`fetchCountries`, `Country`)
 *
 * Utilisé par :
 *   - `components/auth/login-form.tsx` (login par téléphone)
 *   - `components/auth/register-form.tsx` (register par téléphone)
 *   - `components/auth/verify-form.tsx`
 *   - Tout form avec saisie téléphone
 */

'use client';

import { useEffect, useMemo, useState } from 'react';

import { ChevronDownIcon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@workspace/ui/components/input-group';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@workspace/ui/components/command';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import { ScrollArea } from '@workspace/ui/components/scroll-area';
import { cn } from '@workspace/ui/lib/utils';

import { fetchCountries, type Country } from '@/lib/data/reference';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

export interface PhoneInputProps {
  id?: string;
  name?: string;
  /** Numéro E.164 COMPLET (ex. `+237655000000`). */
  value: string;
  /** Callback — reçoit la valeur E.164 complète. */
  onChange: (value: string) => void;
  /** Code ISO2 du pays par défaut (ex. `CM`, `FR`). */
  defaultCountry?: string;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Trouve le pays dont le `dialCode` est préfixe de `value`, en
 * favorisant les indicatifs les plus longs (évite la collision
 * `+1` vs `+1242` Bahamas, `+7` vs `+76` Kazakhstan, etc.).
 */
function matchCountryByValue(countries: Country[], value: string): Country | null {
  if (!value) return null;
  const matches = countries
    .filter((c) => value.startsWith(c.dialCode))
    .sort((a, b) => b.dialCode.length - a.dialCode.length);
  return matches[0] ?? null;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Saisie téléphone E.164 — sélecteur pays au début, input au milieu,
 * icône téléphone décorative à la fin.
 *
 * @example Téléphone Cameroun (défaut)
 *   ```tsx
 *   <PhoneInput
 *     id="phone"
 *     value={phone}
 *     onChange={setPhone}
 *     defaultCountry="CM"
 *   />
 *   ```
 *
 * @example Téléphone France par défaut
 *   ```tsx
 *   <PhoneInput
 *     id="phone"
 *     value={phone}
 *     onChange={setPhone}
 *     defaultCountry="FR"
 *   />
 *   ```
 */
export function PhoneInput({
  id,
  name,
  value,
  onChange,
  defaultCountry = 'CM',
  placeholder = '6XX XX XX XX',
  autoComplete = 'tel',
  disabled = false,
  required = false,
  error,
  className,
}: PhoneInputProps) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [open, setOpen] = useState(false);

  // ⚠️ **State interne — drapeau** — source de vérité pour
  //    `activeCountry` quand `value` est vide. Mis à jour par
  //    `handleCountrySelect` ET synchronisé depuis `value` (voir
  //    `useEffect` ci-dessous). Initialisé à `defaultCountry`.
  const [selectedIso2, setSelectedIso2] = useState<string>(defaultCountry);

  // ── Charge les pays (cache module-level — 1 requête par session) ────
  useEffect(() => {
    let cancelled = false;
    fetchCountries()
      .then((list) => {
        if (!cancelled) setCountries(list);
      })
      .catch(() => {
        /* échec silencieux — fallback indicatif manuel */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // ⚠️ **Sync `selectedIso2` ← `value`** — si le parent met à jour
  //    `value` EXTERNELLEMENT (pré-remplissage API, autofill, reset),
  //    on aligne le drapeau sur le pays détecté. **Ne touche PAS**
  //    `selectedIso2` quand `value` est vide (sinon, la sélection
  //    utilisateur serait perdue à chaque clear).
  useEffect(() => {
    if (!value || countries.length === 0) return;
    const match = matchCountryByValue(countries, value);
    if (match && match.iso2 !== selectedIso2) {
      setSelectedIso2(match.iso2);
    }
    // ⚠️ `selectedIso2` non inclus dans les deps — l'effet ne doit
    //    réagir qu'aux changements de `value`/`countries`. Inclure
    //    `selectedIso2` créerait une boucle (setState → effect →
    //    setState → …).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, countries]);

  // ── Pays actif (drapeau affiché + préfixe utilisé) ──────────────────
  //
  // Priorités :
  //   1. `value` a un préfixe connu → ce pays (source de vérité la
  //      plus fiable).
  //   2. `selectedIso2` (dernière sélection utilisateur).
  //   3. `defaultCountry` (fallback initial).
  const activeCountry = useMemo<Country | null>(() => {
    const fromValue = matchCountryByValue(countries, value);
    if (fromValue) return fromValue;

    const fromSelected = countries.find((c) => c.iso2 === selectedIso2);
    if (fromSelected) return fromSelected;

    return countries.find((c) => c.iso2 === defaultCountry) ?? null;
  }, [countries, value, selectedIso2, defaultCountry]);

  // ── Partie locale (chiffres sans le préfixe) ────────────────────────
  const localValue =
    activeCountry && value.startsWith(activeCountry.dialCode)
      ? value.slice(activeCountry.dialCode.length)
      : value;

  // ── Handler saisie ──────────────────────────────────────────────────
  const handleLocalChange = (local: string) => {
    const digits = local.replace(/[^\d]/g, '');
    const prefix = activeCountry?.dialCode ?? '';
    onChange(digits ? `${prefix}${digits}` : '');
  };

  // ── Handler sélection pays ──────────────────────────────────────────
  //
  // ⚠️ **Met à jour `selectedIso2` TOUJOURS** — même sans chiffre,
  //    le drapeau doit refléter le choix utilisateur. C'est le fix
  //    principal du bug « sélection non persistée ».
  const handleCountrySelect = (country: Country) => {
    setSelectedIso2(country.iso2);

    const digits = localValue;
    if (digits) {
      // L'utilisateur avait déjà saisi un numéro → on le re-préfixe.
      onChange(`${country.dialCode}${digits}`);
    } else if (value) {
      // `value` était un préfixe orphelin (ex. reset partiel) → on
      // le nettoie. `activeCountry` dérivera de `selectedIso2`.
      onChange('');
    }
    // else: value déjà vide → rien à notifier au parent.

    setOpen(false);
  };

  return (
    <InputGroup
      className={cn(
        'border-input bg-background shadow-xs h-12 rounded-md px-1 transition-shadow',
        'has-[[data-slot=input-group-control]:focus-visible]:border-ring',
        'has-[[data-slot=input-group-control]:focus-visible]:ring-2',
        'has-[[data-slot=input-group-control]:focus-visible]:ring-ring/20',
        'focus-within:shadow-md',
        error && 'border-destructive',
        className,
      )}
    >
      {/* ══════════════════════════════════════════════════════════════
       *  ZONE 1 — Sélecteur pays (DÉBUT)
       * ══════════════════════════════════════════════════════════════ */}
      <InputGroupAddon align="inline-start" className="p-0 pl-1">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger
            render={
              <InputGroupButton
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                className="h-10 gap-1.5 rounded-md px-3"
                aria-label={
                  activeCountry
                    ? `Indicatif : ${activeCountry.name} (${activeCountry.dialCode})`
                    : 'Choisir un pays'
                }
              />
            }
          >
            {activeCountry ? (
              <>
                <span className="text-base leading-none" aria-hidden>
                  {activeCountry.flag}
                </span>
                <span className="font-mono text-xs">{activeCountry.dialCode}</span>
              </>
            ) : (
              <HugeiconsIcon icon={SmartPhone01Icon} className="size-4" aria-hidden />
            )}
            <HugeiconsIcon icon={ChevronDownIcon} className="size-3 opacity-60" aria-hidden />
          </PopoverTrigger>

          {/* `align="start"` — trigger à gauche, dropdown s'étend vers la droite */}
          <PopoverContent className="w-72 p-0" align="start">
            <Command>
              <CommandInput placeholder="Rechercher un pays…" />
              <CommandList>
                <CommandEmpty>Aucun pays trouvé.</CommandEmpty>
                <ScrollArea className="h-72">
                  <CommandGroup>
                    {countries.map((c) => (
                      <CommandItem
                        key={c.iso2}
                        value={`${c.name} ${c.iso2} ${c.dialCode}`}
                        onSelect={() => handleCountrySelect(c)}
                        aria-selected={c.iso2 === activeCountry?.iso2}
                      >
                        <span className="text-base leading-none" aria-hidden>
                          {c.flag}
                        </span>
                        <span className="flex-1 truncate text-sm">{c.name}</span>
                        <span className="text-muted-foreground font-mono text-xs">
                          {c.dialCode}
                        </span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </ScrollArea>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </InputGroupAddon>

      {/* ══════════════════════════════════════════════════════════════
       *  ZONE 2 — Input numéro (MILIEU)
       * ══════════════════════════════════════════════════════════════ */}
      <InputGroupInput
        id={id}
        name={name}
        type="tel"
        inputMode="numeric"
        value={localValue}
        onChange={(e) => handleLocalChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        required={required}
        aria-invalid={!!error}
        className="h-12 text-sm"
      />

      {/* ══════════════════════════════════════════════════════════════
       *  ZONE 3 — Icône téléphone décorative (FIN)
       *
       * ⚠️ **Purement décorative** — `aria-hidden`. Le label du form
       *    (via `<FormField>`) porte l'information accessible.
       *    N'affecte pas la saisie, n'ouvre PAS le sélecteur.
       * ══════════════════════════════════════════════════════════════ */}
      <InputGroupAddon align="inline-end" className="p-0 pr-3">
        <HugeiconsIcon
          icon={SmartPhone01Icon}
          className={cn(
            'size-4 transition-colors',
            error ? 'text-destructive' : 'text-muted-foreground',
          )}
          aria-hidden
        />
      </InputGroupAddon>
    </InputGroup>
  );
}
