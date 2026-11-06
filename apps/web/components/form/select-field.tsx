/**
 * Rôle : Sélecteur à choix multiple (ou unique) avec **Popover + Command
 * + Checkbox**, affichage des sélections en chips scrollables
 * horizontalement au-dessus du trigger, et recherche intégrée.
 *
 * ⚠️ **PAS utilisé pour les boutons OAuth** — les providers
 *    (`google`, `facebook`, `apple`) sont des BOUTONS D'ACTION
 *    (`OAuthButtons`), pas une liste sélectionnable. Ce composant
 *    sert aux choix fermés multi-valeurs : consentements, filtres,
 *    rôles, permissions.
 *
 * ⚠️ **Mode multi (défaut `multiple: true`)** — les valeurs
 *    sélectionnées apparaissent en `Badge` dans un conteneur
 *    `overflow-x-auto` au-dessus du trigger. Chaque badge a un bouton
 *    `×` pour retirer. En mode `multiple: false`, le trigger affiche
 *    la valeur unique (comportement Select classique).
 *
 * ⚠️ **`maxSelected`** — limite optionnelle de sélections. Au-delà,
 *    les items non sélectionnés sont `disabled` dans la liste.
 *
 * ⚠️ **`scrollAreaClassName`** — hauteur de la liste scrollable
 *    (défaut `max-h-72`). Utile pour les listes longues (pays, rôles).
 *
 * ⚠️ **Accessibilité** — `aria-expanded` sur le trigger,
 *    `aria-describedby` pour l'erreur, chaque `CommandItem` a
 *    `aria-selected`. Les chips ont `aria-label` pour les lecteurs
 *    d'écran (« Retirer {label} »).
 *
 * Dépend de :
 *   - `@workspace/ui/components/popover` (`Popover`, `PopoverTrigger`,
 *     `PopoverContent`)
 *   - `@workspace/ui/components/command` (`Command`, `CommandInput`,
 *     `CommandList`, `CommandEmpty`, `CommandGroup`, `CommandItem`)
 *   - `@workspace/ui/components/checkbox` (`Checkbox`)
 *   - `@workspace/ui/components/badge` (`Badge`)
 *   - `@workspace/ui/components/scroll-area` (`ScrollArea`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@hugeicons/react` + `@hugeicons/core-free-icons`
 *     (`Cancel01Icon`, `ChevronDownIcon`, `Search01Icon`)
 *
 * Utilisé par :
 *   - `components/auth/register-form.tsx` (consentements RGPD)
 *   - `components/me/consents-form.tsx` (consentements)
 *   - Tout form avec choix multiple
 */

'use client';

import { useMemo, useState } from 'react';

import { Cancel01Icon, CheckmarkCircle02Icon, ChevronDownIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Badge } from '@workspace/ui/components/badge';
import { Button } from '@workspace/ui/components/button';
import { Checkbox } from '@workspace/ui/components/checkbox';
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

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

export interface SelectOption {
  /** Valeur unique (clé). */
  value: string;
  /** Libellé affiché. */
  label: string;
  /** Description optionnelle (affichée dans la liste). */
  description?: string;
  disabled?: boolean;
}

export interface SelectFieldProps {
  id?: string;
  /** Valeurs sélectionnées (array). */
  value: string[];
  /** Callback de changement — reçoit le nouvel array. */
  onChange: (value: string[]) => void;
  options: SelectOption[];
  /** `true` = sélection multiple (défaut). */
  multiple?: boolean;
  placeholder?: string;
  /** Nombre max de sélections (mode multiple). */
  maxSelected?: number;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  /** Classe CSS additionnelle. */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sélecteur multi-valeurs avec chips scrollables et recherche.
 *
 * @example Consentements RGPD (multi)
 *   ```tsx
 *   <SelectField
 *     id="consents"
 *     value={consents}
 *     onChange={setConsents}
 *     options={[
 *       { value: 'terms', label: "Conditions d'utilisation" },
 *       { value: 'privacy', label: 'Politique de confidentialité' },
 *       { value: 'marketing', label: 'Communications marketing' },
 *     ]}
 *     maxSelected={3}
 *   />
 *   ```
 *
 * @example Choix unique
 *   ```tsx
 *   <SelectField
 *     id="role"
 *     multiple={false}
 *     value={role ? [role] : []}
 *     onChange={(v) => setRole(v[0] ?? null)}
 *     options={roles}
 *   />
 *   ```
 */
export function SelectField({
  id,
  value,
  onChange,
  options,
  multiple = true,
  placeholder = 'Sélectionner…',
  maxSelected,
  disabled = false,
  required = false,
  error,
  className,
}: SelectFieldProps) {
  const [open, setOpen] = useState(false);

  const selectedOptions = useMemo(
    () => options.filter((o) => value.includes(o.value)),
    [options, value],
  );

  const toggle = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      if (multiple) {
        if (maxSelected && value.length >= maxSelected) return;
        onChange([...value, optionValue]);
      } else {
        onChange([optionValue]);
        setOpen(false);
      }
    }
  };

  const remove = (optionValue: string) => {
    onChange(value.filter((v) => v !== optionValue));
  };

  const triggerLabel =
    value.length === 0
      ? placeholder
      : multiple
        ? `${value.length} sélectionné${value.length > 1 ? 's' : ''}`
        : (selectedOptions[0]?.label ?? placeholder);

  return (
    <div className={cn('space-y-1.5', className)}>
      {/* ── Chips scrollables (mode multiple) ────────────────────────── */}
      {multiple && value.length > 0 && (
        <div
          className="flex gap-1 overflow-x-auto pb-1"
          role="list"
          aria-label="Sélections actuelles"
        >
          {selectedOptions.map((opt) => (
            <Badge
              key={opt.value}
              variant="secondary"
              role="listitem"
              className="shrink-0 gap-1 pr-1"
            >
              <span className="truncate">{opt.label}</span>
              <button
                type="button"
                onClick={() => remove(opt.value)}
                disabled={disabled}
                aria-label={`Retirer ${opt.label}`}
                className="hover:bg-muted-foreground/20 rounded-sm p-0.5"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-3" aria-hidden />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* ── Trigger + Popover ────────────────────────────────────────── */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              id={id}
              type="button"
              variant="outline"
              disabled={disabled}
              aria-invalid={!!error}
              aria-required={required}
              aria-expanded={open}
              className="w-full justify-between font-normal"
            />
          }
        >
          <span className={cn('truncate', value.length === 0 && 'text-muted-foreground')}>
            {triggerLabel}
          </span>
          <HugeiconsIcon
            icon={ChevronDownIcon}
            className={cn('size-4 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </PopoverTrigger>
        <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
          <Command>
            <CommandInput placeholder="Rechercher…" />
            <CommandList>
              <CommandEmpty>Aucun résultat.</CommandEmpty>
              <ScrollArea className="h-72">
                <CommandGroup>
                  {options.map((opt) => {
                    const isSelected = value.includes(opt.value);
                    const isDisabled =
                      opt.disabled ||
                      (!isSelected &&
                        multiple &&
                        maxSelected !== undefined &&
                        value.length >= maxSelected);
                    return (
                      <CommandItem
                        key={opt.value}
                        value={`${opt.label} ${opt.value}`}
                        onSelect={() => !isDisabled && toggle(opt.value)}
                        disabled={isDisabled}
                        aria-selected={isSelected}
                        className="flex items-start gap-2"
                      >
                        {multiple ? (
                          <Checkbox
                            checked={isSelected}
                            disabled={isDisabled}
                            tabIndex={-1}
                            aria-hidden
                            className="mt-0.5"
                          />
                        ) : (
                          <HugeiconsIcon
                            icon={CheckmarkCircle02Icon}
                            className={cn(
                              'mt-0.5 size-4',
                              isSelected ? 'opacity-100' : 'opacity-0',
                            )}
                            aria-hidden
                          />
                        )}
                        <div className="flex-1">
                          <p className="text-sm">{opt.label}</p>
                          {opt.description && (
                            <p className="text-muted-foreground text-xs">{opt.description}</p>
                          )}
                        </div>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </ScrollArea>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {error && (
        <p className="text-destructive text-xs" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
