/**
 * Rôle : **Top bar de l'app** — barre sticky en haut du `<SidebarInset>`
 * contenant : trigger sidebar, breadcrumb, **palette de commandes**
 * (`⌘K`), et les contrôles globaux (thème, langue, notifications,
 * menu utilisateur).
 *
 * **Structure** :
 *
 *   ```
 *   header (sticky top-0 z-30, h-16, backdrop-blur-md, border-b)
 *   ├── [gauche] flex-1 items-center gap-2 px-4
 *   │   ├── <SidebarTrigger />          (hamburger mobile / collapse desktop)
 *   │   ├── <Separator vertical />
 *   │   ├── <AppBreadcrumb />           (hidden mobile)
 *   │   └── <CommandMenuTrigger />      (centré, max-w-md, hidden mobile)
 *   └── [droite] flex items-center gap-1 px-4
 *       ├── <ThemeToggle variant="icon" />
 *       ├── <LocaleSwitcher variant="compact" />
 *       ├── <NotificationsPopover variant="compact" />
 *       ├── <Separator vertical hidden mobile />
 *       └── <UserMenu variant="compact" />
 *   ```
 *
 * **2 variants** :
 *
 *   1. **`variant="default"`** (défaut) — breadcrumb + command menu
 *      trigger + tous les contrôles, `h-16`.
 *
 *   2. **`variant="compact"`** — sans breadcrumb, sans command trigger
 *      (place limitée), contrôles réduits, `h-14`. Usage : drawers,
 *      sous-layouts denses.
 *
 * ⚠️ **CommandMenuTrigger — intégration** — placé dans une zone
 *    `flex-1 justify-center` APRÈS le breadcrumb. Prend `w-full
 *    max-w-md` (assez large pour le placeholder, pas trop pour ne
 *    pas écraser les contrôles de droite). Caché sur mobile
 *    (`hidden md:flex`) — la place est insuffisante, l'utilisateur
 *    tape `⌘K` s'il a un clavier externe.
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
 *   - `@/components/layout/locale-switcher` (`LocaleSwitcher`)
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
import { LocaleSwitcher } from '@/components/layout/locale-switcher';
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
   * Afficher le `<LocaleSwitcher />` (défaut `true`).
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
  actions,
  className,
}: AppHeaderProps) {
  const isCompact = variant === 'compact';

  return (
    <header
      className={cn(
        'border-border/60 bg-background/80 flex items-center gap-2 border-b backdrop-blur-md',
        isCompact ? 'h-14' : 'h-16',
        sticky && 'sticky top-0 z-30',
        'shrink-0',
        className,
      )}
    >
      {/* ════════════════════════════════════════════════════════════
       *  GAUCHE — Trigger + Breadcrumb + Command menu
       * ════════════════════════════════════════════════════════════ */}
      <div className="flex min-w-0 flex-1 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1 shrink-0" />
        {showBreadcrumb && (
          <>
            <Separator
              orientation="vertical"
              className="mr-1 shrink-0 data-[orientation=vertical]:h-4"
            />
            <AppBreadcrumb variant="compact" className="hidden shrink-0 md:flex" />
          </>
        )}
        {showCommandMenu && (
          <div className="hidden flex-1 justify-center px-4 md:flex">
            <CommandMenuTrigger className="w-full max-w-md" />
          </div>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════
       *  DROITE — Contrôles globaux
       * ════════════════════════════════════════════════════════════ */}
      <div className="flex shrink-0 items-center gap-1 px-4">
        {actions}

        {showTheme && <ThemeToggle variant="icon" size="md" />}

        {showLocale && <LocaleSwitcher variant="compact" size="md" align="end" side="bottom" />}

        {showNotifications && <NotificationsPopover variant="compact" />}

        {showUserMenu && (
          <>
            <Separator
              orientation="vertical"
              className="mx-1 hidden data-[orientation=vertical]:h-6 md:block"
            />
            <UserMenu variant="compact" size="md" side="bottom" align="end" />
          </>
        )}
      </div>
    </header>
  );
}

AppHeader.displayName = 'AppHeader';
