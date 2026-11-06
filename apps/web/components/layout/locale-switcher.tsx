/**
 * Rôle : **Sélecteur de langue unifié** — remplace l'ancienne paire
 * `locale-switcher.tsx` + `mobile-language-switcher.tsx`. Un seul
 * composant exporte **2 entrées** :
 *
 *   1. **`<LocaleSwitcher />`** — composant standalone avec 4 variants
 *      (`dropdown` / `compact` / `inline` / `pills`). Utilisé dans le
 *      header public, l'`app-header` desktop, la `public-site-header`.
 *
 *   2. **`<LocaleSwitcherMenuItem />`** — rendu comme **sub-menu**
 *      d'un `<DropdownMenu>` parent. Utilisé dans les menus mobiles
 *      (`app-header` mobile dropdown, `public-site-header` mobile
 *      dropdown) : la langue devient une option de navigation dans
 *      le menu principal, avec navigation vers la sous-liste puis
 *      retour automatique au menu parent via le comportement natif
 *      `<DropdownMenuSub>`.
 *
 * **4 variants pour `<LocaleSwitcher />`** :
 *
 *   1. **`dropdown`** (défaut) — trigger `flag + CODE + chevron` (h-9),
 *      ouvre un `<Popover>` avec `<Command>` (recherche + liste
 *      scrollable). L'option active porte un checkmark.
 *
 *   2. **`compact`** — trigger `flag + chevron` uniquement (h-8, dense),
 *      même Popover/Command. Usage : sidebar repliée, header dense.
 *
 *   3. **`inline`** — chips `FR | EN | ES | …` en ligne, PAS de
 *      dropdown. `<Link>` directs avec `locale={code}`. Chips actifs
 *      en `bg-primary text-primary-foreground`.
 *
 *   4. **`pills`** — pills `flag + label natif` en ligne. Même
 *      principe que `inline` mais plus expressif visuellement
 *      (utilise l'espace horizontal). Usage : footer, page settings.
 *
 * ⚠️ **Suppression de `mobile-language-switcher.tsx`** — l'ancien
 *    composant (2 exports `DesktopLanguageSwitcher` /
 *    `MobileLanguageSwitcher`) est DÉPRÉCIÉ. Tous les consommateurs
 *    doivent migrer vers :
 *      - `<LocaleSwitcher variant="dropdown" />` (remplace `Desktop…`) ;
 *      - `<LocaleSwitcherMenuItem />` INSIDE un `<DropdownMenuContent>`
 *        parent (remplace `Mobile…`).
 *
 * ⚠️ **Chevron indicateur** — le trigger des variants `dropdown` et
 *    `compact` porte un `<ChevronDownIcon className="size-3 opacity-60" />`,
 *    aligné sur `<PhoneInput>` (`components/form/phone-input.tsx`).
 *    Signale visuellement l'ouverture d'une liste. Ne PAS omettre.
 *
 * ⚠️ **Drapeaux emoji — pas d'images** — `LOCALES[locale].flag` contient
 *    un emoji (`'🇫🇷'`). Aucun asset SVG, aucune requête réseau. Rendu
 *    dans un `<span aria-hidden>` — le nom natif du label porte
 *    l'information accessible.
 *
 * ⚠️ **Switch locale = `<Link locale={code} href={pathname}>`** —
 *    `usePathname()` (next-intl) retourne le path SANS préfixe locale
 *    (`/o/abc/invoices`), donc `<Link locale="en">` navigue vers
 *    `/en/o/abc/invoices` **sans perdre la page courante**. Si on
 *    utilisait `router.replace(pathname)` avec pathname brut, on
 *    atterrirait sur une 404 (préfixe locale absent).
 *
 * ⚠️ **`<DropdownMenuSub>` — comportement back natif** — quand le
 *    `LocaleSwitcherMenuItem` est placé dans un `<DropdownMenuContent>`
 *    parent, shadcn fournit AUTOMATIQUEMENT :
 *      - ouverture de la sous-liste au clic ;
 *      - bouton back (chevron) sur les sous-items ;
 *      - clavier (`ArrowRight` pour entrer, `ArrowLeft` pour sortir).
 *    Ne PAS réimplémenter — juste composer `DropdownMenuSub` +
 *    `DropdownMenuSubTrigger` + `DropdownMenuSubContent`.
 *
 * ⚠️ **Recherche — `Command` filtrage natif** — `CommandInput`
 *    filtre côté client (fuzzy match sur `value`). On passe
 *    `value={`${code} ${nativeLabel} ${label}`}` sur chaque
 *    `CommandItem` pour matcher code ISO, nom natif ET nom français
 *    (ex. taper « arabe » trouve « العربية »).
 *
 * ⚠️ **SSR-safe** — `useLocale()` retourne la locale serveur au
 *    premier rendu (pas de mismatch). `usePathname()` retourne le
 *    path sans préfixe. Aucun accès `window` / `document`.
 *
 * Dépend de :
 *   - `next-intl` (`useLocale`, `useTranslations`)
 *   - `@/i18n/navigation` (`Link`, `usePathname`)
 *   - `@/i18n/routing` (`routing`, `Locale`)
 *   - `@/lib/constants/config` (`LOCALES`)
 *   - `@workspace/ui/components/{button,command,dropdown-menu,popover}`
 *   - `@hugeicons/core-free-icons` (`ChevronDownIcon`,
 *     `CheckmarkIcon`, `LanguageCircleIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/public-site-header.tsx` — `<LocaleSwitcher variant="dropdown" />` (desktop), `<LocaleSwitcherMenuItem />` dans le Sheet mobile
 *   - `components/layout/app-header.tsx` — `<LocaleSwitcher variant="compact" />`
 *   - `components/layout/app-footer.tsx` — `<LocaleSwitcher variant="pills" />`
 *   - `app/[locale]/settings/preferences/page.tsx` — `<LocaleSwitcher variant="pills" />`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { Checkmark, ChevronDownIcon, LanguageCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Link, usePathname } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { LOCALES } from '@/lib/constants/config';
import { Button } from '@workspace/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@workspace/ui/components/command';
import {
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@workspace/ui/components/popover';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du sélecteur de langue.
 *
 *   - `'dropdown'` — trigger `flag + CODE + chevron` + Popover/Command ;
 *   - `'compact'` — trigger `flag + chevron` (dense) + Popover/Command ;
 *   - `'inline'` — chips `FR | EN | …` en ligne, Link directs ;
 *   - `'pills'` — pills `flag + label natif` en ligne, Link directs.
 */
export type LocaleSwitcherVariant = 'dropdown' | 'compact' | 'inline' | 'pills';

/**
 * Taille du trigger (variants `dropdown` et `compact` uniquement).
 */
export type LocaleSwitcherSize = 'sm' | 'md' | 'lg';

/**
 * Props du `<LocaleSwitcher />`.
 */
export interface LocaleSwitcherProps {
  /**
   * Variante visuelle (défaut `'dropdown'`).
   */
  variant?: LocaleSwitcherVariant;

  /**
   * Taille du trigger (défaut `'md'`). Ignorée pour `inline` et `pills`.
   */
  size?: LocaleSwitcherSize;

  /**
   * Alignement du Popover sur le trigger (défaut `'end'`).
   * Ignoré pour `inline` / `pills`.
   */
  align?: 'start' | 'center' | 'end';

  /**
   * Côté d'ouverture du Popover (défaut `'bottom'`).
   * Ignoré pour `inline` / `pills`.
   */
  side?: 'top' | 'bottom' | 'left' | 'right';

  /**
   * Activer la recherche `Command` (défaut `true`).
   *
   * ⚠️ Ignoré pour `inline` / `pills`. `compact` et `dropdown`
   *    affichent toujours la recherche si `true`. Passer `false`
   *    pour une liste simple sans barre de recherche.
   */
  showSearch?: boolean;

  /**
   * Afficher le drapeau emoji (défaut `true`).
   * Utile de le désactiver si l'environnement cible ne rend pas les
   * emojis correctement (ex. vieux terminals, certains OS).
   */
  showFlag?: boolean;

  /**
   * Afficher le nom natif à côté du drapeau (défaut `true`).
   * Ignoré pour `compact` (affiche uniquement le drapeau) et
   * `inline` (affiche uniquement le code).
   */
  showNativeLabel?: boolean;

  /**
   * Callback après changement de locale. Utile pour fermer un Sheet
   * parent, tracker l'usage (`posthog.capture('locale_switch')`),
   * etc. N'affecte PAS la navigation (qui passe par `<Link>`).
   */
  onLocaleChange?: (next: Locale) => void;

  /**
   * Classe CSS additionnelle sur le conteneur racine.
   */
  className?: string;

  /**
   * Classe CSS additionnelle sur le trigger (variants `dropdown` /
   * `compact`). Utile pour forcer `w-full` dans un Sheet / dialog.
   */
  triggerClassName?: string;
}

/**
 * Props du `<LocaleSwitcherMenuItem />` — sub-menu dans un
 * `<DropdownMenu>` parent.
 */
export interface LocaleSwitcherMenuItemProps {
  /**
   * Label affiché sur le `<DropdownMenuSubTrigger>`.
   * Défaut : clé i18n `navigation.language` (« Langue »), avec
   * fallback `'Langue'` si la clé est absente.
   */
  label?: string;

  /**
   * Afficher le drapeau dans la sous-liste (défaut `true`).
   */
  showFlag?: boolean;

  /**
   * Callback après changement de locale (avant fermeture du menu
   * parent). Utile pour analytics.
   */
  onLocaleChange?: (next: Locale) => void;

  /**
   * Classe CSS additionnelle sur le `<DropdownMenuSubTrigger>`.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Mapping taille → classes de trigger.
 *
 * ⚠️ **Aligné sur les boutons shadcn** — `sm` : `h-8 px-2 text-xs`,
 *    `md` : `h-9 px-3 text-sm`, `lg` : `h-10 px-4 text-sm`. Le
 *    `font-medium` vient du `Button` par défaut.
 */
const TRIGGER_SIZE_CLASSES: Record<LocaleSwitcherSize, string> = {
  sm: 'h-8 gap-1 rounded-md px-2 text-xs',
  md: 'h-9 gap-1.5 rounded-md px-3 text-sm',
  lg: 'h-10 gap-2 rounded-md px-4 text-sm',
};

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL — LocaleSwitcher
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sélecteur de langue standalone — 4 variants.
 *
 * @example Header desktop (dropdown)
 *   ```tsx
 *   <LocaleSwitcher variant="dropdown" align="end" />
 *   ```
 *
 * @example Sidebar compact
 *   ```tsx
 *   <LocaleSwitcher variant="compact" size="sm" />
 *   ```
 *
 * @example Footer (pills)
 *   ```tsx
 *   <LocaleSwitcher variant="pills" />
 *   ```
 *
 * @example Chips inline
 *   ```tsx
 *   <LocaleSwitcher variant="inline" />
 *   ```
 */
export function LocaleSwitcher({
  variant = 'dropdown',
  size = 'md',
  align = 'end',
  side = 'bottom',
  showSearch = true,
  showFlag = true,
  showNativeLabel = true,
  onLocaleChange,
  className,
  triggerClassName,
}: LocaleSwitcherProps) {
  const currentLocale = useLocale() as Locale;
  const current = LOCALES[currentLocale];
  const pathname = usePathname();

  // ── Variants inline / pills — Link directs, pas de dropdown ────────
  if (variant === 'inline' || variant === 'pills') {
    const isPills = variant === 'pills';
    return (
      <div
        className={cn('inline-flex items-center gap-1', isPills && 'flex-wrap gap-2', className)}
        role="group"
        aria-label="Sélection de langue"
      >
        {routing.locales.map((code) => {
          const info = LOCALES[code];
          const isActive = code === currentLocale;
          return (
            <Link
              key={code}
              href={pathname}
              locale={code}
              onClick={() => onLocaleChange?.(code)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'inline-flex items-center gap-1.5 transition-colors',
                isPills
                  ? 'rounded-full border px-3 py-1.5 text-xs font-medium'
                  : 'rounded px-2 py-1 text-xs font-medium',
                isActive
                  ? isPills
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-primary text-primary-foreground'
                  : isPills
                    ? 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {isPills && showFlag && <span aria-hidden>{info.flag}</span>}
              <span>{isPills ? info.nativeLabel : code.toUpperCase()}</span>
            </Link>
          );
        })}
      </div>
    );
  }

  // ── Variants dropdown / compact — Popover + Command ───────────────
  const isCompact = variant === 'compact';
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Changer de langue (actuelle : ${current.nativeLabel})`}
            className={cn(TRIGGER_SIZE_CLASSES[size], 'font-medium', triggerClassName)}
          />
        }
      >
        {showFlag && <span aria-hidden>{current.flag}</span>}
        {!isCompact && <span className="font-mono text-xs">{currentLocale.toUpperCase()}</span>}
        <HugeiconsIcon icon={ChevronDownIcon} className="size-3 opacity-60" aria-hidden />
      </PopoverTrigger>

      <PopoverContent align={align} side={side} className="w-64 p-0">
        <Command>
          {showSearch && <CommandInput placeholder="Rechercher une langue…" />}
          <CommandList>
            <CommandEmpty>Aucune langue trouvée.</CommandEmpty>
            <CommandGroup>
              {routing.locales.map((code) => {
                const info = LOCALES[code];
                const isActive = code === currentLocale;
                return (
                  <CommandItem
                    key={code}
                    value={`${code} ${info.label} ${info.nativeLabel}`}
                    onSelect={() => {
                      setOpen(false);
                      onLocaleChange?.(code);
                    }}
                    asChild
                  >
                    <Link href={pathname} locale={code} className="cursor-pointer">
                      {showFlag && (
                        <span aria-hidden className="text-base leading-none">
                          {info.flag}
                        </span>
                      )}
                      <span className="flex-1 truncate">
                        {showNativeLabel ? info.nativeLabel : info.label}
                      </span>
                      <span className="text-muted-foreground font-mono text-xs">
                        {code.toUpperCase()}
                      </span>
                      {isActive && (
                        <HugeiconsIcon
                          icon={Checkmark}
                          className="text-primary size-4 shrink-0"
                          aria-hidden
                        />
                      )}
                    </Link>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

LocaleSwitcher.displayName = 'LocaleSwitcher';

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT SECONDAIRE — LocaleSwitcherMenuItem
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sélecteur de langue comme **sub-menu** d'un `<DropdownMenu>` parent
 * (mobiles / menus denses).
 *
 * ⚠️ **Doit être rendu DANS un `<DropdownMenuContent>`** — shadcn
 *    fournit le comportement back natif (`DropdownMenuSub`).
 *
 * ⚠️ **Pas de Popover / Command** — le parent gère déjà l'overlay et
 *    la fermeture. Le sous-menu est une simple liste de
 *    `<DropdownMenuItem>` avec Link.
 *
 * @example Menu mobile (parent = DropdownMenu)
 *   ```tsx
 *   <DropdownMenu>
 *     <DropdownMenuTrigger asChild>
 *       <Button variant="ghost" size="icon">
 *         <MenuIcon />
 *       </Button>
 *     </DropdownMenuTrigger>
 *     <DropdownMenuContent align="end" className="w-56">
 *       <DropdownMenuItem asChild>
 *         <Link href="/me">Profil</Link>
 *       </DropdownMenuItem>
 *       <LocaleSwitcherMenuItem />
 *       <DropdownMenuSeparator />
 *       <DropdownMenuItem onClick={logout}>Déconnexion</DropdownMenuItem>
 *     </DropdownMenuContent>
 *   </DropdownMenu>
 *   ```
 */
export function LocaleSwitcherMenuItem({
  label,
  showFlag = true,
  onLocaleChange,
  className,
}: LocaleSwitcherMenuItemProps) {
  const t = useTranslations('navigation');
  const currentLocale = useLocale() as Locale;
  const pathname = usePathname();

  // Fallback si la clé i18n est absente (preview / dev)
  let displayLabel = label;
  if (!displayLabel) {
    try {
      displayLabel = t('language');
    } catch {
      displayLabel = 'Langue';
    }
  }

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger className={cn('gap-2', className)}>
        <HugeiconsIcon icon={LanguageCircleIcon} className="size-4" aria-hidden />
        <span>{displayLabel}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-56">
        {routing.locales.map((code) => {
          const info = LOCALES[code];
          const isActive = code === currentLocale;
          return (
            <DropdownMenuItem key={code}>
              <Link
                href={pathname}
                locale={code}
                onClick={() => onLocaleChange?.(code)}
                aria-current={isActive ? 'page' : undefined}
                className="cursor-pointer"
              >
                {showFlag && (
                  <span aria-hidden className="text-base leading-none">
                    {info.flag}
                  </span>
                )}
                <span className="flex-1 truncate">{info.nativeLabel}</span>
                {isActive && (
                  <HugeiconsIcon
                    icon={Checkmark}
                    className="text-primary size-4 shrink-0"
                    aria-hidden
                  />
                )}
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

LocaleSwitcherMenuItem.displayName = 'LocaleSwitcherMenuItem';
