/**
 * Rôle : **Sélecteur de thème unifié** — bascule entre `light` /
 * `dark` / `system` via `next-themes`. Un seul composant exporte
 * 4 variants adaptés à tous les contextes UI.
 *
 * **4 variants** :
 *
 *   1. **`dropdown`** (défaut) — trigger `icône actuelle + label +
 *      chevron`, ouvre un `<DropdownMenu>` avec 3 items riches
 *      (icône encadrée + label + checkmark actif). Items larges,
 *      hover **neutre** (pas de bleu), état actif subtil.
 *
 *   2. **`icon`** — bouton icône seul (carré), cycle au clic :
 *      `light → dark → system → light`. `aria-label` annonce la
 *      PROCHAINE valeur (« Passer à Sombre »).
 *
 *   3. **`segmented`** — `<ToggleGroup type="single">` avec 3 boutons
 *      `icône + label`. Visuellement « 3-way switch » (onglet actif
 *      `bg-background shadow-sm`, inactifs `text-muted-foreground`).
 *      Utilisé dans les pages settings où l'utilisateur voit les 3
 *      options d'un coup d'œil.
 *
 *   4. **`switch`** — `<Switch>` binaire `light ↔ dark`, avec icônes
 *      soleil/lune en labels. Le mode `system` est masqué (traité
 *      comme `light` si actif).
 *
 * **Corrections de design — V1.1** :
 *
 *   ⚠️ **Fini le bleu dans le dropdown** — plusieurs sources de bleu
 *      dans la version précédente :
 *        - `DropdownMenuItem` shadcn utilise `focus:bg-accent` (accent
 *          souvent bleu-clair dans les thèmes par défaut) ;
 *        - le `CheckIcon` actif utilisait `text-primary` (bleu).
 *      Fix :
 *        - override `focus:bg-muted focus:text-foreground` sur les
 *          items (hover neutre, indépendant du thème) ;
 *        - checkmark en `text-foreground` (noir en light, blanc en
 *          dark — neutre universel) ;
 *        - état actif : `bg-muted/50` (subtil, pas bleu).
 *
 *   ⚠️ **Fini les boutons trop petits** — items dropdown
 *      agrandis : `py-2.5 px-3` (vs `py-1.5 px-2`), icônes dans un
 *      carré `size-9 bg-muted/70 rounded-lg` (au lieu d'un simple
 *      `size-4`), label `text-sm font-medium`, espacement `gap-3`.
 *      Le menu fait `w-56` (vs `w-40`) — les items respirent.
 *
 *   ⚠️ **Segmented amélioré** — boutons `h-9 px-3` (au lieu de
 *      `size-9` carrés), icône + label, conteneur `bg-muted p-1
 *      rounded-lg` (pill propre), item actif `bg-background
 *      shadow-sm` (pas `bg-secondary` qui pouvait être bleu).
 *
 *   ⚠️ **Icon-only — hover neutre** — override
 *      `focus:bg-muted focus:text-foreground` pour éviter le
 *      `hover:bg-accent` de shadcn (bleu). Le `Switch` garde
 *      `bg-primary` quand `checked` — c'est le standard UI universel
 *      pour un toggle (distinction ON/OFF binaire), pas une
 *      incohérence visuelle.
 *
 * ⚠️ **Hydratation Next.js + next-themes** — `useTheme()` retourne
 *    `undefined` pour `theme` et `resolvedTheme` au premier rendu
 *    serveur. Ce composant utilise un `mounted` state (`useState` +
 *    `useEffect`) pour éviter un mismatch d'hydratation :
 *      - pendant `!mounted` → bouton placeholder visuel (disabled,
 *        pas de clic, pas de label dynamique) ;
 *      - après `mounted` → rendu complet avec l'icône réelle.
 *    Alternative : `suppressHydrationWarning` sur le conteneur racine.
 *    On préfère la version contrôlée (`mounted`) — comportement
 *    explicite et testable.
 *
 * ⚠️ **Icônes `Sun03Icon` / `Moon02Icon` / `ComputerIcon`** —
 *    équivalents sémantiques des `Sun` / `Moon` / `Monitor` de lucide
 *    (hugeicons exclusif côté projet). `ComputerIcon` est utilisé
 *    pour `system` (visible comme « Système » dans les labels).
 *
 * ⚠️ **`resolvedTheme` vs `theme`** — `theme` retourne la PRÉFÉRENCE
 *    (`'light' | 'dark' | 'system'`). `resolvedTheme` retourne le
 *    thème EFFECTIF (`'light' | 'dark'`) après résolution du système.
 *    - Icône / label du trigger : `theme` (préférence utilisateur).
 *    - Variant `switch` : utilise `resolvedTheme` pour la position
 *      ON/OFF (binaire effectif).
 *
 * ⚠️ **Labels traduits** — clés `common.theme.light` / `.dark` /
 *    `.system`. Un catalogue incomplet affiche le code de la clé
 *    brute (fallback) — jamais d'exception.
 *
 * ⚠️ **`<ThemeProvider>` obligatoire en amont** — le composant
 *    assume que `app-providers.tsx` a enveloppé l'app dans
 *    `<NextThemesProvider attribute="class">`. Sans ce wrapper,
 *    `useTheme()` throw. Voir `providers/theme-provider.tsx`.
 *
 * Dépend de :
 *   - `next-themes` (`useTheme`)
 *   - `next-intl` (`useTranslations`)
 *   - `@workspace/ui/components/button` (`Button`)
 *   - `@workspace/ui/components/dropdown-menu` (`DropdownMenu`,
 *     `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuTrigger`)
 *   - `@workspace/ui/components/switch` (`Switch`)
 *   - `@workspace/ui/components/toggle-group` (`ToggleGroup`,
 *     `ToggleGroupItem`)
 *   - `@hugeicons/core-free-icons` (`Sun03Icon`, `Moon02Icon`,
 *     `ComputerIcon`, `ChevronDownIcon`, `CheckIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<ThemeToggle variant="icon" />`
 *   - `components/layout/public-site-header.tsx` — `<ThemeToggle variant="icon" />`
 *   - `app/[locale]/(app)/me/preferences/page.tsx` — `<ThemeToggle variant="segmented" />`
 *   - `app/[locale]/(app)/platform/settings/page.tsx` — `<ThemeToggle variant="dropdown" />`
 *   - `components/layout/app-footer.tsx` — `<ThemeToggle variant="switch" />`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';

import {
  CheckIcon,
  ChevronDownIcon,
  ComputerIcon,
  Moon02Icon,
  Sun03Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { Button } from '@workspace/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { Switch } from '@workspace/ui/components/switch';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/components/toggle-group';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du sélecteur de thème.
 *
 *   - `'dropdown'` — icône + label + chevron, ouvre un menu à 3 items ;
 *   - `'icon'` — bouton icône seul, cycle au clic ;
 *   - `'segmented'` — ToggleGroup 3 boutons icône + label (light/dark/system) ;
 *   - `'switch'` — Switch binaire (light ↔ dark, system masqué).
 */
export type ThemeToggleVariant = 'dropdown' | 'icon' | 'segmented' | 'switch';

/**
 * Taille du trigger (variants `dropdown` et `icon`).
 */
export type ThemeToggleSize = 'sm' | 'md' | 'lg';

/**
 * Props du `<ThemeToggle />`.
 */
export interface ThemeToggleProps {
  /**
   * Variante visuelle (défaut `'dropdown'`).
   */
  variant?: ThemeToggleVariant;

  /**
   * Taille du trigger (défaut `'md'`). Ignorée pour `segmented` et
   * `switch` (qui utilisent leurs propres dimensions shadcn).
   */
  size?: ThemeToggleSize;

  /**
   * Afficher le label textuel à côté de l'icône (variant `dropdown`
   * uniquement). Défaut `true`. Passer `false` pour un trigger
   * icône + chevron seul (header dense).
   */
  showLabel?: boolean;

  /**
   * Alignement du menu déroulant (variant `dropdown`).
   * Défaut `'end'`.
   */
  align?: 'start' | 'center' | 'end';

  /**
   * Classe CSS additionnelle sur le conteneur racine.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONSTANTES INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Modes de thème possibles (alignés sur `next-themes`).
 */
const THEMES = ['light', 'dark', 'system'] as const;
type ThemeMode = (typeof THEMES)[number];

/**
 * Ordre de cycle pour la variante `icon`.
 *
 * ⚠️ **Aligné sur la mémoire utilisateur** — cliquer une fois passe
 *    de clair à sombre (le cas le plus fréquent), puis à système
 *    (rare, mais utile). Ne PAS changer l'ordre sans raison.
 */
const THEME_CYCLE: readonly ThemeMode[] = ['light', 'dark', 'system'];

/**
 * Mapping icône par mode.
 */
const THEME_ICONS: Record<ThemeMode, IconSvgElement> = {
  light: Sun03Icon,
  dark: Moon02Icon,
  system: ComputerIcon,
};

/**
 * Mapping classe de taille trigger (variant `dropdown`).
 */
const TRIGGER_SIZE_CLASSES: Record<ThemeToggleSize, string> = {
  sm: 'h-8 gap-1 rounded-md px-2 text-xs',
  md: 'h-9 gap-1.5 rounded-md px-3 text-sm',
  lg: 'h-10 gap-2 rounded-md px-4 text-sm',
};

/**
 * Mapping classes taille `icon` (bouton carré).
 */
const ICON_BUTTON_SIZE_CLASSES: Record<ThemeToggleSize, string> = {
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-10',
};

/**
 * Classes partagées pour **neutraliser le bleu** shadcn par défaut.
 *
 * ⚠️ **Pourquoi c'est nécessaire** — les composants shadcn `Button`
 *    (`variant="ghost"`) et `DropdownMenuItem` utilisent
 *    `focus:bg-accent focus:text-accent-foreground`. Dans la plupart
 *    des thèmes par défaut, `--accent` est un bleu très clair — d'où
 *    l'impression que le dropdown « est toujours bleu ».
 *
 *    On force un hover/active **neutre** (`--muted` + `--foreground`)
 *    qui reste cohérent quel que soit le thème (light ou dark).
 */
const NEUTRAL_FOCUS_CLASSES =
  'focus:bg-muted focus:text-foreground focus-visible:bg-muted focus-visible:text-foreground';

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Retourne la fonction de label (traduction).
 *
 * ⚠️ `useTranslations` gère lui-même le fallback (clé brute affichée
 *    si absente). Pas de try/catch nécessaire — `t(mode)` ne throw
 *    jamais pour une clé manquante, il retourne la clé.
 *
 * @internal
 */
function useThemeLabels() {
  const t = useTranslations('common.theme');
  return (mode: ThemeMode): string => t(mode);
}

/**
 * Type guard : vérifie qu'une string est un `ThemeMode` valide.
 *
 * @internal
 */
function isThemeMode(value: string | undefined): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sélecteur de thème — 4 variants.
 *
 * @example Header (icon only, cycle au clic)
 *   ```tsx
 *   <ThemeToggle variant="icon" />
 *   ```
 *
 * @example Settings (segmented 3-way avec labels)
 *   ```tsx
 *   <ThemeToggle variant="segmented" />
 *   ```
 *
 * @example Platform settings (dropdown avec label)
 *   ```tsx
 *   <ThemeToggle variant="dropdown" showLabel />
 *   ```
 *
 * @example Footer (switch binaire)
 *   ```tsx
 *   <ThemeToggle variant="switch" />
 *   ```
 */
export function ThemeToggle({
  variant = 'dropdown',
  size = 'md',
  showLabel = true,
  align = 'end',
  className,
}: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const labelOf = useThemeLabels();
  const [mounted, setMounted] = useState(false);

  // ⚠️ Empêche le mismatch d'hydratation — `theme` est `undefined`
  //    au premier rendu SSR. Après `mounted`, l'icône réelle apparaît.
  useEffect(() => {
    setMounted(true);
  }, []);

  // ── Mode actif (préférence utilisateur, PAS `resolvedTheme`) ──────
  const currentMode: ThemeMode = mounted && isThemeMode(theme) ? theme : 'system';

  // ── Icône actuelle ───────────────────────────────────────────────
  const CurrentIcon = THEME_ICONS[currentMode];

  // ════════════════════════════════════════════════════════════════════
  // VARIANT — ICON (bouton cycle)
  // ════════════════════════════════════════════════════════════════════
  if (variant === 'icon') {
    // Calcul du mode suivant dans le cycle
    const currentIndex = THEME_CYCLE.indexOf(currentMode);
    const nextMode = THEME_CYCLE[(currentIndex + 1) % THEME_CYCLE.length] ?? 'light';
    const nextLabel = labelOf(nextMode);
    const currentLabel = labelOf(currentMode);

    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setTheme(nextMode)}
        disabled={!mounted}
        aria-label={`Thème : ${currentLabel}. Cliquer pour passer à ${nextLabel}.`}
        title={`Passer à ${nextLabel}`}
        className={cn(ICON_BUTTON_SIZE_CLASSES[size], NEUTRAL_FOCUS_CLASSES, className)}
      >
        {mounted ? (
          <HugeiconsIcon icon={CurrentIcon} className="size-4.5" aria-hidden />
        ) : (
          // Placeholder SSR — évite le mismatch d'hydratation
          <span className="size-4.5" aria-hidden />
        )}
      </Button>
    );
  }

  // ════════════════════════════════════════════════════════════════════
  // VARIANT — SWITCH (binaire light ↔ dark)
  // ════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **`Switch` garde `bg-primary` quand `checked`** — c'est le
  //    standard UI universel pour un toggle binaire (distinction
  //    ON/OFF forte). Ne PAS neutraliser ici : la couleur « ON » est
  //    attendue par les utilisateurs. La cohérence « pas de bleu »
  //    concerne les états hover/focus, pas l'état actif d'un switch.
  if (variant === 'switch') {
    const isDark = mounted && resolvedTheme === 'dark';

    return (
      <div className={cn('inline-flex items-center gap-2', className)}>
        <HugeiconsIcon icon={Sun03Icon} className="text-muted-foreground size-4" aria-hidden />
        <Switch
          checked={isDark}
          onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
          disabled={!mounted}
          aria-label={`Thème ${isDark ? 'sombre' : 'clair'}`}
        />
        <HugeiconsIcon icon={Moon02Icon} className="text-muted-foreground size-4" aria-hidden />
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════
  // VARIANT — SEGMENTED (ToggleGroup 3-way)
  // ════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **Pas de `bg-secondary` sur l'actif** — dans certains thèmes,
  //    `--secondary` est bleu-clair. On utilise `bg-background +
  //    shadow-sm` à la place : un « onglet blanc avec ombre » (light)
  //    ou « carte élevée » (dark) qui fonctionne dans tous les thèmes
  //    sans dépendre d'une couleur particulière.
  if (variant === 'segmented') {
    return (
      <ToggleGroup
        value={[currentMode]}
        onValueChange={(values) => {
          const value = values[0];
          if (isThemeMode(value)) setTheme(value);
        }}
        className={cn('bg-muted inline-flex items-center gap-0.5 rounded-lg p-1', className)}
        aria-label="Choix du thème"
      >
        {THEMES.map((mode) => {
          const Icon = THEME_ICONS[mode];
          const label = labelOf(mode);
          return (
            <ToggleGroupItem
              key={mode}
              value={mode}
              aria-label={label}
              title={label}
              disabled={!mounted}
              className={cn(
                // Base — cohérent dans tous les thèmes
                'text-muted-foreground inline-flex h-9 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-all',
                // Hover neutre (pas bleu)
                'hover:text-foreground hover:bg-transparent',
                // Actif — onglet "soulevé" (white + shadow en light)
                'data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-sm',
              )}
            >
              <HugeiconsIcon icon={Icon} className="size-4" aria-hidden />
              {/* Label masqué en très petits écrans (sm+) */}
              <span className="hidden sm:inline">{label}</span>
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    );
  }

  // ════════════════════════════════════════════════════════════════════
  // VARIANT — DROPDOWN (défaut)
  // ════════════════════════════════════════════════════════════════════
  //
  // ⚠️ **Design refait V1.1** :
  //      - `DropdownMenuContent` élargi (`w-56` + `p-1.5`) — les items
  //        respirent.
  //      - Item : `py-2.5 px-3 gap-3 rounded-md` — plus haut, plus aéré.
  //      - Icône encadrée dans un carré `size-9 bg-muted/70 rounded-lg`
  //        — visuellement équilibré (Linear/Raycast style).
  //      - Label `text-sm font-medium` — hiérarchie typographique claire.
  //      - Checkmark `text-foreground` (PAS `text-primary` — évite le
  //        bleu).
  //      - Hover neutre `focus:bg-muted focus:text-foreground`
  //        (override shadcn `focus:bg-accent`).
  //      - État actif : `bg-muted/50` (subtil, sans couleur).
  const currentLabel = labelOf(currentMode);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!mounted}
            aria-label={`Thème : ${currentLabel}`}
            className={cn(
              TRIGGER_SIZE_CLASSES[size],
              'font-medium',
              NEUTRAL_FOCUS_CLASSES,
              className,
            )}
          >
            {mounted ? (
              <HugeiconsIcon icon={CurrentIcon} className="size-4" aria-hidden />
            ) : (
              <span className="size-4" aria-hidden />
            )}
            {showLabel && <span>{currentLabel}</span>}
            <HugeiconsIcon icon={ChevronDownIcon} className="size-3 opacity-60" aria-hidden />
          </Button>
        }
      />
      <DropdownMenuContent align={align} className="w-56 p-1.5">
        {THEMES.map((mode) => {
          const Icon = THEME_ICONS[mode];
          const isActive = mode === currentMode;
          return (
            <DropdownMenuItem
              key={mode}
              onClick={() => setTheme(mode)}
              aria-current={isActive ? 'true' : undefined}
              className={cn(
                // Base — spacing + radius propres
                'cursor-pointer gap-3 rounded-md px-3 py-2.5',
                // Hover NEUTRE (override shadcn focus:bg-accent → bleu)
                NEUTRAL_FOCUS_CLASSES,
                // État actif — fond subtil sans couleur
                isActive && 'bg-muted/50',
              )}
            >
              {/* Icône encadrée — carré muted, style Linear/Raycast */}
              <span
                className="bg-muted/70 flex size-9 shrink-0 items-center justify-center rounded-lg"
                aria-hidden="true"
              >
                <HugeiconsIcon icon={Icon} className="text-muted-foreground size-4.5" />
              </span>
              {/* Label — flex-1 pour pousser le checkmark à droite */}
              <span className="flex-1 text-left text-sm font-medium">{labelOf(mode)}</span>
              {/* Checkmark — neutre (foreground, pas primary) */}
              {isActive && (
                <HugeiconsIcon icon={CheckIcon} className="text-foreground size-4" aria-hidden />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

ThemeToggle.displayName = 'ThemeToggle';
