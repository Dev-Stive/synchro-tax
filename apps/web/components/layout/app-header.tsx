'use client';

/**
 * Rôle : Barre supérieure sticky (h-16). Contenu : OrganizationSwitcher, AppBreadcrumb, recherche globale (⌘K), NotificationsPopover, ThemeToggle, LocaleSwitcher, UserMenu. Border-b, backdrop-blur.
 *
 * Dépend de :
 *   - apps/web/components/layout/app-breadcrumb.tsx
 *   - apps/web/components/layout/theme-toggle.tsx
 *   - apps/web/components/layout/locale-switcher.tsx
 *   - apps/web/components/layout/notifications-popover.tsx
 *   - apps/web/components/layout/organization-switcher.tsx
 *   - apps/web/components/layout/user-menu.tsx
 *
 * À implémenter :
 *   - export function AppHeader()
 *
 * À respecter :
 *   - 'use client' (interactions).
 *   - z-30, sticky top-0.
 *   - Recherche globale (placeholder) → palette ⌘K plus tard.
 */
import { AppBreadcrumb } from './app-breadcrumb';
import { LocaleSwitcher } from './locale-switcher';
import { NotificationsPopover } from './notifications-popover';
import { OrganizationSwitcher } from './organization-switcher';
import { ThemeToggle } from './theme-toggle';
import { UserMenu } from './user-menu';

/**
 * Barre supérieure sticky (h-16).
 * Contenu : OrganizationSwitcher, AppBreadcrumb, NotificationsPopover,
 * ThemeToggle, LocaleSwitcher, UserMenu.
 */
export function AppHeader() {
  return (
    <header className="border-border bg-background/95 sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <OrganizationSwitcher />
        <AppBreadcrumb />
      </div>
      <div className="flex items-center gap-1">
        <NotificationsPopover />
        <ThemeToggle />
        <LocaleSwitcher />
        <UserMenu />
      </div>
    </header>
  );
}
