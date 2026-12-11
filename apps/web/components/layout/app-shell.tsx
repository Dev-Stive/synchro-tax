/**
 * Rôle : **Shell principal de l'app** — wrapper qui assemble
 * `<CommandMenu>` (provider Cmd+K) → `<SidebarProvider>` contenant la
 * sidebar pleine hauteur (sauf sur la sélection et la création
 * d’organisations) et la zone de contenu avec son header.
 *
 * **Structure** :
 *
 *   ```
 *   <CommandMenu>                        (Cmd+K global)
 *     <SidebarProvider>
 *       [<AppSidebar variant="sidebar" />] (sauf sélection/création d’organisation)
 *       <SidebarInset>                   (unique landmark de page)
 *         <AppHeader />                  (logo à la place du trigger sur ces pages)
 *           <div className="flex flex-1 flex-col overflow-y-auto">
 *             {children}
 *           </div>
 *           <AppFooter />
 *         </SidebarInset>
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
 * ⚠️ **Sidebar pleine hauteur** — lorsqu'elle est rendue, la navigation
 *    occupe toute la hauteur du shell. Elle est absente sur les pages
 *    de sélection et de création d’organisation, où le logo remplace
 *    le trigger dans l’en-tête.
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
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Blocks,
  Calculator,
  FileCheck2,
  FileText,
  Landmark,
  LayoutDashboard,
  Receipt,
  ShieldCheck,
  Send,
  Settings,
  UserRound,
} from 'lucide-react';

import { SidebarInset, SidebarProvider } from '@workspace/ui/components/sidebar';
import { cn } from '@workspace/ui/lib/utils';

import { AppFooter } from '@/components/layout/app-footer';
import { AppHeader } from '@/components/layout/app-header';
import type { NotificationItem } from '@/components/layout/notifications-popover';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { CommandMenu } from '@/components/layout/command-menu';
import { MarketplaceActivationDialog } from '@/components/layout/marketplace-activation-dialog';
import { Link, usePathname } from '@/i18n/navigation';
import {
  adminPaths,
  orgPaths,
  dashboardPaths,
  mePaths,
  partnerPaths,
} from '@/lib/constants/routes';
import { PERMISSION, type PermissionCode } from '@/lib/constants/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTranslations } from 'next-intl';
import { notificationsApi } from '@/features/notifications/notifications/api';
import { appPartnersApi } from '@/features/app-partners/api';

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
  const { session } = useAuth();
  const pathname = usePathname();
  const isOrganizationSelection =
    pathname === dashboardPaths.home || pathname === dashboardPaths.newOrganization;
  const isNewOrganizationPage = pathname === dashboardPaths.newOrganization;
  const isMeRoute = pathname === mePaths.home || pathname.startsWith(`${mePaths.home}/`);
  const isPartnerRoute =
    pathname === partnerPaths.home || pathname.startsWith(`${partnerPaths.home}/`);
  const isOrganizationRoute = /^\/o\/[^/]+/.test(pathname);
  const notificationQuery = useQuery({
    queryKey: ['me', 'notifications', 'header'],
    queryFn: () => notificationsApi.list(4),
    enabled: Boolean(session),
  });
  const headerNotifications: NotificationItem[] = (notificationQuery.data ?? []).map((item) => {
    const paths = item.organization_id ? orgPaths(item.organization_id) : null;
    const href =
      paths && item.related_object_id
        ? item.related_object_type === 'organization_obligation'
          ? `${paths.taxObligations}/${item.related_object_id}`
          : item.related_object_type === 'declaration_case'
            ? `${paths.declarationCases}/${item.related_object_id}`
            : item.related_object_type === 'invoice'
              ? paths.invoiceDetail(item.related_object_id)
              : item.related_object_type === 'accounting_entry'
                ? `${paths.accountingEntries}/${item.related_object_id}`
                : item.related_object_type === 'document'
                  ? `${paths.documents}/documents/${item.related_object_id}`
                  : paths.settings
        : mePaths.notifications;
    return {
      id: item.id,
      title: item.type.replaceAll('.', ' · '),
      description: Object.entries(item.params)
        .map(([key, value]) => `${key}: ${String(value ?? '')}`)
        .join(' · '),
      href,
      read: item.read_at !== null,
      createdAt: item.created_at,
    };
  });

  // ── Le contenu du shell (sidebar + inset) ─────────────────────────
  const shell = (
    <SidebarProvider className={cn('h-svh min-h-0 flex-row overflow-hidden', className)}>
      {!isOrganizationSelection && (
        <AppSidebar
          variant="sidebar"
          collapsible="icon"
          showSiteLogo={isPartnerRoute}
          showOrgSwitcher={!isMeRoute && !isPartnerRoute}
          showContentHeader={showHeader}
        />
      )}

      <SidebarInset className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {showHeader && (
          <AppHeader
            variant={headerVariant}
            showCommandMenu={showCommandMenu}
            showSidebarTrigger={!isOrganizationSelection}
            showSiteLogo={isOrganizationSelection}
            notifications={headerNotifications}
          />
        )}
        <div
          className={cn(
            'md:ms-(--sidebar-extension-offset) flex min-h-0 flex-1 touch-pan-y flex-col overflow-x-hidden transition-[margin-inline-start] duration-200 ease-linear [-webkit-overflow-scrolling:touch] motion-reduce:transition-none',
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
      {isOrganizationRoute && <MarketplaceActivationDialog />}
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
  const tSidebar = useTranslations('navigation.sidebar');
  const { session } = useAuth();
  const isMeRoute = pathname === mePaths.home || pathname.startsWith(`${mePaths.home}/`);
  const isPartnerRoute =
    pathname === partnerPaths.home || pathname.startsWith(`${partnerPaths.home}/`);
  const partnerProfile = useQuery({
    queryKey: ['me', 'app-partner'],
    queryFn: appPartnersApi.getMyProfile,
    enabled: Boolean(session),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const organizationId =
    pathname.match(/^\/o\/([^/]+)/)?.[1] ??
    session?.organizations.find(
      (organization) =>
        organization.kind === 'staff' && organization.id === session.currentOrganizationId,
    )?.id ??
    session?.organizations.find((organization) => organization.kind === 'staff')?.id ??
    null;
  const org = organizationId ? orgPaths(organizationId) : null;
  const organizationPermissions = organizationId
    ? (session?.organizationPermissions[organizationId] ?? [])
    : [];
  const hasOrganizationPermission = (permission: PermissionCode) =>
    organizationPermissions.includes(permission);
  const isAdminRoute = pathname === adminPaths.home || pathname.startsWith(`${adminPaths.home}/`);
  const platformPermissions = session?.platformPermissions;
  const hasPlatformPermission = (permission: PermissionCode) =>
    platformPermissions?.has(permission) ?? false;
  const links = isPartnerRoute
    ? [
        { href: partnerPaths.home, label: tSidebar('dashboard'), icon: LayoutDashboard },
        { href: partnerPaths.apps, label: tSidebar('applications'), icon: Blocks },
        {
          href: partnerPaths.publicationRequests,
          label: tSidebar('publicationRequests'),
          icon: Send,
        },
        { href: partnerPaths.integrations, label: tSidebar('integrations'), icon: Settings },
        ...(session?.organizations.some((organization) => organization.kind === 'staff')
          ? [{ href: dashboardPaths.home, label: t('organizations'), icon: Building2 }]
          : []),
        ...(session?.platformPermissions.size
          ? [
              {
                href: adminPaths.home,
                label: tSidebar('sections.administration'),
                icon: ShieldCheck,
              },
            ]
          : []),
        { href: mePaths.home, label: tSidebar('personalSpace'), icon: UserRound },
      ]
    : isMeRoute
      ? [
          { href: mePaths.home, label: tSidebar('personalSpace'), icon: LayoutDashboard },
          { href: mePaths.profile, label: tSidebar('profile'), icon: UserRound },
          { href: mePaths.sessions, label: tSidebar('sessions'), icon: ShieldCheck },
          ...(partnerProfile.data
            ? [{ href: partnerPaths.home, label: tSidebar('partnerWorkspace'), icon: Building2 }]
            : []),
          ...(session?.organizations.some((organization) => organization.kind === 'staff')
            ? [{ href: dashboardPaths.home, label: t('organizations'), icon: Building2 }]
            : []),
          ...(session?.platformPermissions.size
            ? [
                {
                  href: adminPaths.home,
                  label: tSidebar('sections.administration'),
                  icon: ShieldCheck,
                },
              ]
            : []),
        ]
      : isAdminRoute
        ? [
            { href: adminPaths.home, label: t('dashboard'), icon: LayoutDashboard },
            ...(hasPlatformPermission(PERMISSION.PLATFORM_MANAGE_USERS)
              ? [{ href: adminPaths.users, label: t('users'), icon: Receipt }]
              : []),
            ...(hasPlatformPermission(PERMISSION.PLATFORM_MANAGE_USERS)
              ? [{ href: adminPaths.appPartners, label: 'Partenaires', icon: Building2 }]
              : []),
            ...(hasPlatformPermission(PERMISSION.PLATFORM_MANAGE_USERS) &&
            hasPlatformPermission(PERMISSION.PLATFORM_MANAGE_MARKETPLACE)
              ? [{ href: adminPaths.organizations, label: t('organizations'), icon: Calculator }]
              : []),
            ...(partnerProfile.data
              ? [{ href: partnerPaths.home, label: tSidebar('partnerWorkspace'), icon: Building2 }]
              : []),
            ...(session?.organizations.some((organization) => organization.kind === 'staff')
              ? [{ href: dashboardPaths.home, label: t('organizations'), icon: Building2 }]
              : []),
            { href: mePaths.home, label: tSidebar('personalSpace'), icon: UserRound },
          ]
        : org
          ? [
              ...(hasOrganizationPermission(PERMISSION.ORGANIZATION_READ)
                ? [{ href: org.dashboard, label: t('dashboard'), icon: LayoutDashboard }]
                : []),
              ...(hasOrganizationPermission(PERMISSION.ACCOUNTING_READ)
                ? [{ href: org.accountingEntries, label: tSidebar('accounting'), icon: Calculator }]
                : []),
              ...(hasOrganizationPermission(PERMISSION.DECLARATIONS_READ)
                ? [
                    {
                      href: org.declarationCases,
                      label: tSidebar('declarations'),
                      icon: FileCheck2,
                    },
                  ]
                : []),
              ...(hasOrganizationPermission(PERMISSION.TAX_READ)
                ? [{ href: org.taxObligations, label: tSidebar('tax'), icon: Landmark }]
                : []),
              ...(hasOrganizationPermission(PERMISSION.DOCUMENTS_READ)
                ? [{ href: org.documents, label: tSidebar('documents'), icon: FileText }]
                : []),
              ...(hasOrganizationPermission(PERMISSION.INVOICES_READ)
                ? [{ href: org.invoices, label: t('invoicing'), icon: Receipt }]
                : []),
              ...(hasOrganizationPermission(PERMISSION.ORGANIZATION_READ)
                ? [{ href: org.settings, label: tSidebar('overview'), icon: Building2 }]
                : []),
              { href: mePaths.home, label: tSidebar('personalSpace'), icon: UserRound },
              ...(partnerProfile.data
                ? [
                    {
                      href: partnerPaths.home,
                      label: tSidebar('partnerWorkspace'),
                      icon: Building2,
                    },
                  ]
                : []),
              ...(session?.platformPermissions.size
                ? [
                    {
                      href: adminPaths.home,
                      label: tSidebar('sections.administration'),
                      icon: ShieldCheck,
                    },
                  ]
                : []),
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
      <ul className="mx-auto flex h-16 max-w-lg items-stretch justify-start overflow-x-auto px-2">
        {links.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="min-w-[4.25rem] flex-1">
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
      </ul>
    </nav>
  );
}
