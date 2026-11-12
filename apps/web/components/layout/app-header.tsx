/**
 * Rôle : **Top bar de l'app** — barre sticky pleine largeur au-dessus
 * de la sidebar et du `<SidebarInset>`
 * contenant : trigger sidebar, breadcrumb, **palette de commandes**
 * (`⌘K`), thème, notifications et menu utilisateur (qui contient
 * aussi le sélecteur de langue).
 *
 * **Structure** :
 *
 *   ```
 *   header (sticky top-0 z-30, h-16, backdrop-blur-md, border-b)
 *   ├── [gauche] flex-1 items-center gap-2 px-4
 *   │   ├── <SidebarTrigger />          (hamburger mobile / collapse desktop)
 *   │   ├── <Separator vertical />
 *   │   └── <AppBreadcrumb />           (logo / page courante)
 *   └── [droite] flex items-center gap-1 px-4
 *       ├── <CommandMenuTrigger />      (compact, avec les actions)
 *       ├── <ThemeToggle variant="dropdown" />
 *       ├── <NotificationsPopover variant="compact" />
 *       ├── <Separator vertical hidden mobile />
 *       └── <UserMenu variant="compact" />
 *   ```
 *
 * **2 variants** :
 *
 *    1. **`variant="default"`** (défaut) — breadcrumb + palette parmi
 *      les actions + tous les contrôles, `h-16`.
 *
 *    2. **`variant="compact"`** — breadcrumb compact et contrôles
 *      réduits, `h-14`. La palette est masquée sous `sm` si l'espace
 *      est limité.
 *
 * ⚠️ **CommandMenuTrigger — intégration** — aligné avec les actions à
 *    droite, en largeur réduite et avec un style pill. Il n'occupe
 *    plus le centre du header. Caché sur les petits écrans lorsque
 *    l'espace manque; le raccourci clavier reste disponible.
 *
 * ⚠️ **`CommandMenuTrigger` requiert `<CommandMenu>` parent** — le
 *    shell wrappe déjà. Un header seul (sans shell) throw
 *    `useCommandMenu must be used within <CommandMenu>`. Utiliser
 *    `<AppShell>` OU wrapper manuellement.
 *
 * ⚠️ **`sticky top-0` + `backdrop-blur-md`** — fixé au scroll,
 *    fond semi-transparent + flou. `z-30` (au-dessus du main,
 *    en-dessous des Dialog/Sheet z-50).
 *
 * ⚠️ **Langue dans le menu utilisateur** — le contrôle de langue
 *    standalone a été retiré de cette barre pour éviter le doublon.
 *    `showLocale` conserve son API et contrôle l'option de langue du
 *    menu utilisateur. Le thème et les notifications restent accessibles.
 *
 * ⚠️ **Personnalisation complète** — flags `showBreadcrumb`,
 *    `showCommandMenu`, `showTheme`, `showLocale`,
 *    `showNotifications`, `showUserMenu`, slot `actions`.
 *
 * Dépend de :
 *   - `@workspace/ui/components/sidebar` (`SidebarTrigger`)
 *   - `@workspace/ui/components/separator` (`Separator`)
 *   - `@/components/layout/command-menu` (`CommandMenuTrigger`)
 *   - `@/components/layout/app-breadcrumb` (`AppBreadcrumb`)
 *   - `@/components/layout/theme-toggle` (`ThemeToggle`)
 *   - `@/components/layout/notifications-popover`
 *   - `@/components/layout/user-menu` (`UserMenu`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-shell.tsx` — `<AppHeader />`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import type { ReactNode } from 'react';

import { Separator } from '@workspace/ui/components/separator';
import { SidebarTrigger } from '@workspace/ui/components/sidebar';
import { cn } from '@workspace/ui/lib/utils';

import { AppBreadcrumb } from '@/components/layout/app-breadcrumb';
import { CommandMenuTrigger } from '@/components/layout/command-menu';
import { NotificationsPopover } from '@/components/layout/notifications-popover';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UserMenu } from '@/components/layout/user-menu';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du header.
 */
export type AppHeaderVariant = 'default' | 'compact';

/**
 * Props du `<AppHeader>`.
 */
export interface AppHeaderProps {
  /**
   * Variante visuelle (défaut `'default'`).
   */
  variant?: AppHeaderVariant;

  /**
   * `true` (défaut) → `sticky top-0 z-30`.
   */
  sticky?: boolean;

  /**
   * Afficher le breadcrumb (défaut `true`, `hidden md:block`).
   */
  showBreadcrumb?: boolean;

  /**
   * Afficher le trigger du CommandMenu (défaut `true`, `hidden md:flex`).
   * Passer `false` sur les layouts sans palette.
   */
  showCommandMenu?: boolean;

  /**
   * Afficher le `<ThemeToggle />` (défaut `true`).
   */
  showTheme?: boolean;

  /**
   * Afficher l'option de langue dans le `<UserMenu>` (défaut `true`).
   * Sans menu utilisateur, aucun sélecteur de langue n'est rendu dans le header.
   */
  showLocale?: boolean;

  /**
   * Afficher le `<NotificationsPopover />` (défaut `true`).
   */
  showNotifications?: boolean;

  /**
   * Afficher le `<UserMenu />` (défaut `true`).
   */
  showUserMenu?: boolean;

  /**
   * Afficher le déclencheur de la sidebar (défaut `true`).
   */
  showSidebarTrigger?: boolean;

  /**
   * Slot custom à droite (avant les contrôles globaux).
   */
  actions?: ReactNode;

  /**
   * Classe CSS additionnelle.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Top bar de l'app — sidebar trigger + breadcrumb + command menu +
 * contrôles globaux.
 *
 * @example Header standard
 *   ```tsx
 *   <AppHeader />
 *   ```
 *
 * @example Header compact sans command menu
 *   ```tsx
 *   <AppHeader variant="compact" showCommandMenu={false} />
 *   ```
 */
export function AppHeader({
  variant = 'default',
  sticky = true,
  showBreadcrumb = true,
  showCommandMenu = true,
  showTheme = true,
  showLocale = true,
  showNotifications = true,
  showUserMenu = true,
  showSidebarTrigger = true,
  actions,
  className,
}: AppHeaderProps) {
  const isCompact = variant === 'compact';

  return (
    <header
      className={cn(
        'border-border/60 bg-background/80 flex items-center gap-2 backdrop-blur-md',
        isCompact ? 'h-14' : 'h-16',
        sticky && 'sticky top-0 z-30',
        'shrink-0',
        className,
      )}
    >
      {/* ════════════════════════════════════════════════════════════
       *  GAUCHE — Trigger + logo / page courante
       * ════════════════════════════════════════════════════════════ */}
      <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
        {showSidebarTrigger && (
          <SidebarTrigger
            aria-label="Ouvrir ou réduire le menu latéral"
            className="-ml-1 size-10 shrink-0 rounded-xl [&>svg]:size-5"
          />
        )}
        {showBreadcrumb && (
          <>
            {showSidebarTrigger && (
              <Separator
                orientation="vertical"
                className="mx-1 h-6 shrink-0 self-center data-[orientation=vertical]:h-6"
              />
            )}
            <AppBreadcrumb variant="compact" className="min-w-0" />
          </>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════
       *  DROITE — Contrôles globaux
       * ════════════════════════════════════════════════════════════ */}
      <div className="flex shrink-0 items-center gap-1 px-4">
        {actions}

        {showCommandMenu && (
          <div className="hidden sm:flex">
            <CommandMenuTrigger className="h-10 w-48 rounded-full px-2.5 text-sm lg:w-56" />
          </div>
        )}

        {showNotifications && <NotificationsPopover variant="default" className="rounded-full" />}

        {showTheme && <ThemeToggle variant="dropdown" showLabel={false} size="md" />}

        {showUserMenu && (
          <>
            <Separator
              orientation="vertical"
              className="self-center! mx-1 hidden h-6 data-[orientation=vertical]:h-6 md:block"
            />
            <UserMenu
              variant="compact"
              size="md"
              side="bottom"
              align="end"
              className="rounded-full"
              showLocaleSwitcher={showLocale}
              showThemeSwitcher={showTheme}
            />
          </>
        )}
      </div>
    </header>
  );
}

AppHeader.displayName = 'AppHeader';
