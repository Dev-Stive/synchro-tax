/**
 * Rôle : **Shell principal de l'app** — wrapper qui assemble
 * `<CommandMenu>` (provider Cmd+K) → `<SidebarProvider>` contenant le
 * header supérieur, puis la rangée `<AppSidebar>` + `<SidebarInset>`.
 *
 * **Structure** :
 *
 *   ```
 *   <CommandMenu>                        (Cmd+K global)
 *     <SidebarProvider>
 *       <AppHeader />                    (pleine largeur en haut)
 *       <div className="flex flex-1">
 *         <AppSidebar variant="inset" /> (sans logo)
 *         <SidebarInset>                 (unique landmark de page)
 *           <div className="flex flex-1 flex-col overflow-y-auto">
 *             {children}
 *           </div>
 *           <AppFooter />
 *         </SidebarInset>
 *       </div>
 *     </SidebarProvider>
 *   </CommandMenu>
 *   ```
 *
 * ⚠️ **`<CommandMenu>` à l'extérieur de `<SidebarProvider>`** — le
 *    provider du command menu n'a pas besoin du contexte sidebar. Le
 *    placer à l'extérieur évite toute interférence (le dialog est
 *    portaled hors du tree de toute façon).
 *
 * ⚠️ **`<SidebarProvider>` OBLIGATOIRE** — sans lui :
 *    - `<SidebarTrigger />` (dans `AppHeader`) throw ;
 *    - Le Sheet mobile ne fonctionne pas ;
 *    - Le state `collapsed` est perdu.
 *
 * ⚠️ **Header au-dessus de la navigation** — le header est enfant du
 *    `SidebarProvider` pour que son `SidebarTrigger` ait accès au contexte,
 *    mais reste au-dessus de la rangée sidebar/contenu. La sidebar démarre
 *    sous le header et n'affiche pas un second logo. Les classes de
 *    position s'adaptent à la hauteur `default` ou `compact`.
 *
 * ⚠️ **`variant="inset"` de la sidebar** — sidebar flottante avec
 *    coins arrondis. Le `<SidebarProvider>` gère automatiquement :
 *    desktop fixe, mobile en Sheet overlay.
 *
 * ⚠️ **Un seul landmark `<main>`** — `SidebarInset` porte le landmark ;
 *    le conteneur interne de défilement est un `<div>`.
 *
 * ⚠️ **`min-h-svh` via flex-1** — le conteneur interne flex
 *    pousse le footer en bas. `SidebarInset` a déjà `flex flex-col`,
 *    donc la chaîne fonctionne sans `min-h-screen` manuel.
 *
 * ⚠️ **Pas de `<PageContainer>` ici** — chaque page décide de son
 *    padding. Sinon double padding.
 *
 * ⚠️ **`children` — RSC safe** — le shell est client (SidebarProvider,
 *    CommandMenu, useState), mais `children` peut être un Server
 *    Component (Next.js gère). Les pages restent Server Components.
 *
 * ⚠️ **`CommandMenu` — wrapper extérieur** — le shell DOIT inclure
 *    `<CommandMenu>` sinon `<CommandMenuTrigger>` dans le header
 *    throw. Découplage : si un sous-layout veut sa propre palette,
 *    il peut omettre `CommandMenu` et wrapper différemment.
 *
 * ⚠️ **Personnalisation** — flags `showHeader`, `showFooter`,
 *    `showCommandMenu`. Masquer `CommandMenu` = pas de Cmd+K
 *    (pour les pages "focus" qui ne veulent pas de palette).
 *
 * Dépend de :
 *   - `@workspace/ui/components/sidebar` (`SidebarProvider`,
 *     `SidebarInset`)
 *   - `@/components/layout/app-sidebar` (`AppSidebar`)
 *   - `@/components/layout/app-header` (`AppHeader`)
 *   - `@/components/layout/app-footer` (`AppFooter`)
 *   - `@/components/layout/command-menu` (`CommandMenu`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `app/[locale]/(app)/layout.tsx` — `<AppShell>{children}</AppShell>`
 *
 * Migrations d'origine :
 *   - `0002_identity` (users, sessions — contexte sidebar)
 */

'use client';

import type { ReactNode } from 'react';
import { Calculator, LayoutDashboard, Receipt } from 'lucide-react';

import { SidebarInset, SidebarProvider, SidebarTrigger } from '@workspace/ui/components/sidebar';
import { cn } from '@workspace/ui/lib/utils';

import { AppFooter } from '@/components/layout/app-footer';
import { AppHeader } from '@/components/layout/app-header';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { CommandMenu } from '@/components/layout/command-menu';
import { Link, usePathname } from '@/i18n/navigation';
import { adminPaths, orgPaths, dashboardPaths } from '@/lib/constants/routes';
import { useAuth } from '@/providers/auth-provider';
import { useTranslations } from 'next-intl';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Props du `<AppShell>`.
 */
export interface AppShellProps {
  /**
   * Contenu principal (pages). **Ne PAS wrapper dans un
   * `<PageContainer>`** — chaque page décide de son padding.
   */
  children: ReactNode;

  /**
   * Afficher le header (défaut `true`).
   */
  showHeader?: boolean;

  /**
   * Afficher le footer (défaut `false`).
   */
  showFooter?: boolean;

  /**
   * Afficher la palette Cmd+K (défaut `true`). Passer `false` pour
   * les pages "focus" (éditeur plein écran, wizard) qui ne veulent
   * pas de palette.
   *
   * ⚠️ Si `false`, `<AppHeader showCommandMenu>` doit aussi être
   *    `false` (sinon le trigger throw). Le shell propage
   *    automatiquement.
   */
  showCommandMenu?: boolean;

  /**
   * Variante du header (défaut `'default'`).
   */
  headerVariant?: 'default' | 'compact';

  /**
   * Classe CSS additionnelle sur le conteneur défilant des pages.
   */
  mainClassName?: string;

  /**
   * Classe CSS additionnelle sur `<SidebarProvider>`.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Shell principal — command menu + sidebar + header + main + footer.
 *
 * @example Layout authentifié standard
 *   ```tsx
 *   export default function AppLayout({ children }) {
 *     return <AppShell>{children}</AppShell>;
 *   }
 *   ```
 *
 * @example Page "focus" (sans header, sans footer, sans palette)
 *   ```tsx
 *   <AppShell
 *     showHeader={false}
 *     showFooter={false}
 *     showCommandMenu={false}
 *   >
 *     <EditorPage />
 *   </AppShell>
 *   ```
 */
export function AppShell({
  children,
  showHeader = true,
  showFooter = false,
  showCommandMenu = true,
  headerVariant = 'default',
  mainClassName,
  className,
}: AppShellProps) {
  const pathname = usePathname();
  const isOrganizationSelection =
    pathname === dashboardPaths.home || pathname === dashboardPaths.newOrganization;
  const isNewOrganizationPage = pathname === dashboardPaths.newOrganization;

  // ── Le contenu du shell (sidebar + inset) ─────────────────────────
  const shell = (
    <SidebarProvider className={cn('h-svh min-h-0 flex-col overflow-hidden', className)}>
      {showHeader && (
        <AppHeader
          variant={headerVariant}
          showCommandMenu={showCommandMenu}
          showSidebarTrigger={!isOrganizationSelection}
        />
      )}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {!isOrganizationSelection && (
          <AppSidebar
            variant="inset"
            collapsible="icon"
            showSiteLogo={false}
            className={
              headerVariant === 'compact' ? 'md:top-14! md:h-auto!' : 'md:top-16! md:h-auto!'
            }
          />
        )}

        <SidebarInset className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div
            className={cn(
              'flex min-h-0 flex-1 touch-pan-y flex-col overflow-x-hidden [-webkit-overflow-scrolling:touch]',
              isNewOrganizationPage ? 'overflow-hidden' : 'overflow-y-auto overscroll-y-auto',
              !isOrganizationSelection && 'pb-20 md:pb-0',
              mainClassName,
            )}
          >
            {children}

            {showFooter && <AppFooter />}
          </div>
        </SidebarInset>
        {!isOrganizationSelection && <AppMobileNav />}
      </div>
    </SidebarProvider>
  );

  // ── Sans palette : rendu direct ──────────────────────────────────
  if (!showCommandMenu) {
    return shell;
  }

  // ── Avec palette : wrapper ───────────────────────────────────────
  return <CommandMenu>{shell}</CommandMenu>;
}

AppShell.displayName = 'AppShell';

function AppMobileNav() {
  const pathname = usePathname();
  const t = useTranslations('navigation');
  const { session } = useAuth();
  const organizationId =
    pathname.match(/^\/o\/([^/]+)/)?.[1] ?? session?.currentOrganizationId ?? null;
  const org = organizationId ? orgPaths(organizationId) : null;
  const links = org
    ? [
        { href: org.dashboard, label: t('dashboard'), icon: LayoutDashboard },
        { href: org.accounting, label: t('accounting'), icon: Calculator },
        { href: org.invoices, label: t('invoicing'), icon: Receipt },
      ]
    : pathname === adminPaths.home || pathname.startsWith(`${adminPaths.home}/`)
      ? [
          { href: adminPaths.home, label: t('dashboard'), icon: LayoutDashboard },
          { href: adminPaths.users, label: t('users'), icon: Receipt },
          { href: adminPaths.organizations, label: t('organizations'), icon: Calculator },
        ]
      : [
          {
            href: dashboardPaths.home,
            label: t('organizations'),
            icon: LayoutDashboard,
          },
        ];

  return (
    <nav
      aria-label={t('mobileMenu')}
      className="bg-background/95 border-border fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-lg items-stretch justify-around px-2">
        {links.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex flex-1">
              <Link
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex w-full flex-col items-center justify-center gap-1 text-[11px] font-medium',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          <div className="text-muted-foreground flex w-full flex-col items-center justify-center gap-1 text-[11px] font-medium">
            <SidebarTrigger
              aria-label={t('mobileMenu')}
              className="size-10 rounded-xl [&>svg]:size-5"
            />
            <span>{t('mobileMenu')}</span>
          </div>
        </li>
      </ul>
    </nav>
  );
}
