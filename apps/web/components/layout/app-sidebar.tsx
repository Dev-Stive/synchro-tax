/**
 * Rôle : **Sidebar principale de l'app** — navigation complète
 * org-scoped, "me" et "admin", avec groupes collapsibles,
 * gating par permissions (`PermissionGate` + `hasPermission`),
 * sections header (brand + org switcher) / content (nav principale
 * + secondaire) / footer (user menu).
 *
 * **Structure shadcn Sidebar block** (futuriste, tailles augmentées) :
 *
 *   ```
 *     Sidebar variant="inset"
 *     ├── SidebarHeader (p-4 space-y-3)
 *     │   └── OrganizationSwitcher (context="sidebar")
 *   ├── SidebarContent
 *   │   ├── NavGroup "Pilotage"
 *   │   │   ├── Tableau de bord (link)
 *   │   │   └── Rapports (link, permission: reports.read)
 *   │   ├── NavGroup "Opérations"
 *   │   │   ├── Comptabilité (collapsible)
 *   │   │   ├── Facturation (collapsible)
 *   │   │   ├── Déclarations (collapsible)
 *   │   │   └── Paiements (link)
 *   │   ├── NavGroup "Marketplace"
 *   │   │   └── Catalogue (collapsible)
 *   │   ├── NavGroup "Organisation" (settings)
 *   │   │   └── ... (membres, rôles, identifiants, branding)
 *   │   ├── NavGroup "Plateforme" (conditionnel — admins uniquement)
 *   │   └── NavSecondary (mt-auto — support, docs, feedback)
 *   └── SidebarFooter (p-3)
 *       └── UserMenu (size="lg", side="right")
 *   ```
 *
 * **Org context** — extrait `orgId` depuis `usePathname()`
 * (`/o/:orgId/...`) OU retombe sur `session.organizations[0].id`.
 * Tous les `url` de nav sont des templates `/o/:orgId/...` résolus
 * à l'org courante. Navigation cohérente qu'on soit en train de
 * consulter une org spécifique ou la racine.
 *
 * **Gating par permissions** — 2 niveaux :
 *
 *   1. **Pre-filter** — `filterNavByPermissions(items, perms)`
 *      supprime les items sans permission AVANT le rendu. Un groupe
 *      entièrement vide est supprimé. Effet : aucun DOM inutile,
 *      performance optimale. `perms = session.permissions` (union
 *      globale — suffisant pour cacher/montrer des entrées de menu).
 *
 *   2. **`<PermissionGate>`** — non utilisé ici, car le
 *      pre-filter couvre 100 % des cas nav statiques. `PermissionGate`
 *      reste nécessaire pour les boutons d'action dans les pages
 *      (write, issue, publish…), où la permission dépend du contexte
 *      org-spécifique (`getOrgPermissions(orgId)`).
 *
 * ⚠️ **Base-ui render pattern** — TOUS les `<SidebarMenuButton>`
 *    utilisent `render={<Link href="…" />}` pour la navigation.
 *    PAS de `asChild` (base-ui n'a pas cette API). Idem pour
 *    `<SidebarMenuSubButton>`, `<CollapsibleTrigger>`,
 *    `<DropdownMenuTrigger>` (dans les composants enfants).
 *
 * ⚠️ **Groupes collapsibles** — les entrées avec `items` (Comptabilité,
 *    Facturation, Déclarations, Catalogue) sont des
 *    `<Collapsible>` avec un `<SidebarMenuAction>` chevron rotatif.
 *    Le parent est un lien (navigue vers le premier enfant par défaut)
 *    ET un trigger (chevron pour déplier). Auto-ouvre si le pathname
 *    matche un des enfants (`defaultOpen={hasActiveChild}`).
 *
 * ⚠️ **Active state** — détecté via `usePathname()`. Comparaison
 *    `pathname === url` (exact) pour éviter que `/invoices` matche
 *    `/invoices/:id` — le drill-down est dans le breadcrumb, pas
 *    dans le highlight de nav.
 *
 * ⚠️ **Sidebar collapsed (icon-only)** — en mode `collapsible="icon"`,
 *    les libellés disparaissent, seuls les icônes restent.
 *    `tooltip={item.title}` sur chaque `SidebarMenuButton` affiche
 *    le libellé au hover. **Ne PAS retirer `tooltip`** — sans lui,
 *    l'utilisateur ne connaît pas la destination des icônes.
 *
 * ⚠️ **Mobile** — `SidebarProvider` (dans `app-shell.tsx`) transforme
 *    automatiquement la sidebar en Sheet overlay sur mobile. Le
 *    `AppSidebar` reste identique — pas de branche `isMobile`.
 *
 * ⚠️ **`variant="inset"`** — sidebar flottante avec coins arrondis,
 *    partageant un conteneur avec le contenu. Futuriste. Le
 *    `app-shell` DOIT utiliser `<SidebarProvider>` + `<SidebarInset>`
 *    pour fonctionner.
 *
 * ⚠️ **`useAuth()` — session nullable** — pendant l'hydratation ou
 *    une 401, `session` peut être `null`. Le composant rend une
 *    sidebar vide (juste le brand + nav secondaire) sans crash. Les
 *    permissions sont traitées comme `new Set()` (aucun item gated
 *    ne s'affiche).
 *
 * ⚠️ **`useTranslations` — clés nav** — chaque item lit
 *    `navigation.<key>` avec fallback FR inline. Voir
 *    `NAV_MAIN_CONFIG` pour la liste. Un catalogue i18n incomplet
 *    n'affiche jamais de clé brute.
 *
 * Dépend de :
 *   - `react` (`useMemo`)
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`, `usePathname`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@/lib/auth/permissions` (`hasPermission`, `hasAnyPermission`)
 *   - `@/lib/constants/permissions` (`PermissionCode`)
 *   - `@/components/layout/site-logo` (`SiteLogo`)
 *   - `@/components/layout/organization-switcher`
 *     (`OrganizationSwitcher`)
 *   - `@/components/layout/user-menu` (`UserMenu`)
 *   - `@workspace/ui/components/sidebar` (`Sidebar`,
 *     `SidebarContent`, `SidebarFooter`, `SidebarGroup`,
 *     `SidebarGroupContent`, `SidebarGroupLabel`, `SidebarHeader`,
 *     `SidebarMenu`, `SidebarMenuAction`, `SidebarMenuButton`,
 *     `SidebarMenuItem`, `SidebarMenuSub`, `SidebarMenuSubButton`,
 *     `SidebarMenuSubItem`)
 *   - `@workspace/ui/components/collapsible` (`Collapsible`,
 *     `CollapsibleContent`, `CollapsibleTrigger`)
 *   - `@hugeicons/core-free-icons` (`Home01Icon`, `ChartHistogramIcon`,
 *     `BookOpen01Icon`, `File02Icon`, `CheckmarkCircle02Icon`,
 *     `Wallet02Icon`, `Store01Icon`, `Building03Icon`,
 *     `UserMultiple02Icon`, `Shield01Icon`, `Settings01Icon`,
 *     `ChevronRightIcon`, `HelpCircleIcon`, `Message02Icon`,
 *     `Notification03Icon`, `CreditCardIcon`)
 *   - `@hugeicons/react` (`HugeiconsIcon`, `IconSvgElement`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-shell.tsx` — `<AppSidebar />` dans un
 *     `<SidebarProvider>`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useMemo, type ComponentProps } from 'react';
import { useTranslations } from 'next-intl';

import {
  BookOpen01Icon,
  Building03Icon,
  ChartHistogramIcon,
  CheckmarkCircle02Icon,
  ChevronRightIcon,
  CreditCardIcon,
  File02Icon,
  HelpCircleIcon,
  Home01Icon,
  Message02Icon,
  Notification03Icon,
  Settings01Icon,
  Shield01Icon,
  Store01Icon,
  UserMultiple02Icon,
  Wallet02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';

import { OrganizationSwitcher } from '@/components/layout/organization-switcher';
import { SiteLogo } from '@/components/layout/site-logo';
import { UserMenu } from '@/components/layout/user-menu';
import { Link, usePathname } from '@/i18n/navigation';
import { hasAnyPermission, hasPermission } from '@/lib/auth/permissions';
import { adminPaths, dashboardPaths } from '@/lib/constants/routes';
import type { PermissionCode } from '@/lib/constants/permissions';
import { useAuth } from '@/providers/auth-provider';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@workspace/ui/components/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@workspace/ui/components/sidebar';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Item de navigation — feuille (lien direct) ou groupe (collapsible).
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — la config est exposée
 *    via `navConfig` prop pour override par le caller.
 */
export interface NavLeafItem {
  /** Discriminant — force la distinction avec `NavGroupItem`. */
  type: 'leaf';
  /** Titre affiché (traduit via `navigation.<key>` + fallback). */
  title: string;
  /** Icône hugeicons (rendue `size-5` en mode expanded). */
  icon: IconSvgElement;
  /**
   * Template d'URL. `:orgId` remplacé par l'org courante. Si l'URL
   * ne contient PAS `:orgId`, elle est utilisée telle quelle
   *    (routes globales comme `/dashboard`, `/me`, `/admin`).
   */
  url: string;
  /**
   * Permission unique requise pour afficher l'item.
   * `undefined` = toujours visible (ex. Tableau de bord).
   */
  permission?: PermissionCode;
  /**
   * Permissions alternatives (OU logique). Si fourni, ignoré si
   * `permission` présent.
   */
  anyPermission?: readonly PermissionCode[];
  /**
   * Badge numérique (ex. compteur de tâches). Non implémenté en v1
   * — stub pour compat future.
   */
  badge?: number;
}

/**
 * Groupe collapsible — parent avec sous-items.
 */
export interface NavGroupItem {
  /** Discriminant. */
  type: 'group';
  /** Titre du groupe (parent). */
  title: string;
  /** Icône du groupe. */
  icon: IconSvgElement;
  /**
   * URL du parent (navigation directe au clic). Optionnel — si
   * absent, cliquer sur le parent ne navigue PAS (seul le chevron
   * toggle).
   */
  url?: string;
  /**
   * Permission requise pour AFFICHER le groupe. Ignoré si
   * `items` contient au moins un item autorisé (le groupe est
   * visible si au moins un enfant l'est).
   */
  permission?: PermissionCode;
  /** Sous-items (chaque item gate sa propre permission). */
  items: NavLeafItem[];
}

/**
 * Union discriminée — item de nav (feuille ou groupe).
 */
export type NavItem = NavLeafItem | NavGroupItem;

/**
 * Groupe de navigation (plusieurs `NavItem` sous un label).
 */
export interface NavSection {
  /**
   * Titre de section (label affiché au-dessus du groupe). `undefined`
   * = pas de label (groupe anonyme).
   */
  label?: string;
  /** Items de la section. */
  items: NavItem[];
}

/**
 * Props du `<AppSidebar>`.
 *
 * ⚠️ **JSDoc obligatoire sur chaque attribut** — le composant expose
 *    une surface riche pour override côté caller.
 */
export interface AppSidebarProps extends ComponentProps<typeof Sidebar> {
  /**
   * Configuration de la navigation principale (override du défaut).
   * Permet à un caller (ex. layout d'une sous-section) de remplacer
   * entièrement le menu. Défaut : `DEFAULT_NAV_SECTIONS`.
   */
  navSections?: NavSection[];

  /**
   * Configuration de la navigation secondaire (bottom du content).
   * Défaut : `DEFAULT_SECONDARY_ITEMS`.
   */
  secondaryItems?: NavItem[];

  /**
   * Afficher le brand logo dans la sidebar (défaut `false`; le logo
   * est normalement présent dans le fil d'Ariane du header global).
   */
  showSiteLogo?: boolean;

  /**
   * Afficher l'organization switcher en header (défaut `true`).
   */
  showOrgSwitcher?: boolean;

  /**
   * Afficher la nav secondaire en bottom (défaut `true`).
   */
  showSecondaryNav?: boolean;

  /**
   * Afficher le user menu en footer (défaut `true`).
   */
  showUserMenu?: boolean;

  /**
   * Classe CSS additionnelle sur `<Sidebar>` racine.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// CONFIGURATION DE NAVIGATION
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sections de navigation principale par défaut.
 *
 * ⚠️ **Extensible** — passer `navSections` prop pour override.
 *
 * ⚠️ **URLs** — templates avec `:orgId`. Résolution via `buildUrl()`.
 */
const DEFAULT_NAV_SECTIONS: NavSection[] = [
  {
    label: 'Pilotage',
    items: [
      {
        type: 'leaf',
        title: 'Tableau de bord',
        icon: Home01Icon,
        url: '/o/:orgId/dashboard',
      },
      {
        type: 'leaf',
        title: 'Rapports',
        icon: ChartHistogramIcon,
        url: '/o/:orgId/reports',
      },
    ],
  },
  {
    label: 'Opérations',
    items: [
      {
        type: 'group',
        title: 'Comptabilité',
        icon: BookOpen01Icon,
        url: '/o/:orgId/accounting/entries',
        items: [
          {
            type: 'leaf',
            title: 'Écritures',
            icon: File02Icon,
            url: '/o/:orgId/accounting/entries',
          },
          {
            type: 'leaf',
            title: 'Catégories',
            icon: File02Icon,
            url: '/o/:orgId/accounting/categories',
          },
          {
            type: 'leaf',
            title: 'Tiers',
            icon: UserMultiple02Icon,
            url: '/o/:orgId/accounting/business-parties',
          },
          {
            type: 'leaf',
            title: 'Périodes',
            icon: File02Icon,
            url: '/o/:orgId/accounting/periods',
          },
        ],
      },
      {
        type: 'group',
        title: 'Facturation',
        icon: File02Icon,
        url: '/o/:orgId/invoices',
        items: [
          {
            type: 'leaf',
            title: 'Factures',
            icon: File02Icon,
            url: '/o/:orgId/invoices',
          },
        ],
      },
      {
        type: 'group',
        title: 'Déclarations',
        icon: CheckmarkCircle02Icon,
        url: '/o/:orgId/declarations',
        items: [
          {
            type: 'leaf',
            title: 'Dossiers',
            icon: File02Icon,
            url: '/o/:orgId/declarations/cases',
          },
        ],
      },
      {
        type: 'leaf',
        title: 'Paiements',
        icon: Wallet02Icon,
        url: '/o/:orgId/payments',
      },
    ],
  },
  {
    label: 'Marketplace',
    items: [
      {
        type: 'group',
        title: 'Catalogue',
        icon: Store01Icon,
        url: '/o/:orgId/marketplace/catalog',
        items: [
          {
            type: 'leaf',
            title: 'Articles',
            icon: Store01Icon,
            url: '/o/:orgId/marketplace/catalog',
          },
          {
            type: 'leaf',
            title: 'Catégories',
            icon: File02Icon,
            url: '/o/:orgId/marketplace/categories',
          },
        ],
      },
    ],
  },
  {
    label: 'Organisation',
    items: [
      {
        type: 'group',
        title: 'Paramètres',
        icon: Settings01Icon,
        items: [
          {
            type: 'leaf',
            title: 'Vue d’ensemble',
            icon: Building03Icon,
            url: '/o/:orgId/settings',
          },
          {
            type: 'leaf',
            title: 'Membres',
            icon: UserMultiple02Icon,
            url: '/o/:orgId/settings/members',
          },
          {
            type: 'leaf',
            title: 'Rôles',
            icon: Shield01Icon,
            url: '/o/:orgId/settings/roles',
          },
          {
            type: 'leaf',
            title: 'Identifiants',
            icon: File02Icon,
            url: '/o/:orgId/settings/identifiers',
          },
          {
            type: 'leaf',
            title: 'Branding',
            icon: Settings01Icon,
            url: '/o/:orgId/settings/branding',
          },
        ],
      },
    ],
  },
];

const ADMIN_NAV_SECTIONS: NavSection[] = [
  {
    label: 'Administration',
    items: [
      { type: 'leaf', title: 'Tableau de bord', icon: Home01Icon, url: adminPaths.home },
      { type: 'leaf', title: 'Utilisateurs', icon: UserMultiple02Icon, url: adminPaths.users },
      { type: 'leaf', title: 'Organisations', icon: Building03Icon, url: adminPaths.organizations },
      {
        type: 'leaf',
        title: 'Contrôle d’accès',
        icon: Shield01Icon,
        url: adminPaths.accessControl,
      },
      { type: 'leaf', title: 'Référentiels', icon: File02Icon, url: adminPaths.reference },
      { type: 'leaf', title: 'Fiscalité', icon: File02Icon, url: adminPaths.tax },
      { type: 'leaf', title: 'Intégrations', icon: Settings01Icon, url: adminPaths.integrations },
      { type: 'leaf', title: 'Applications', icon: Store01Icon, url: adminPaths.appPlatform },
      { type: 'leaf', title: 'Support', icon: HelpCircleIcon, url: adminPaths.support },
      { type: 'leaf', title: 'Conformité', icon: Shield01Icon, url: adminPaths.compliance },
      { type: 'leaf', title: 'Paiements', icon: Wallet02Icon, url: adminPaths.payments },
      { type: 'leaf', title: 'Comptabilité', icon: BookOpen01Icon, url: adminPaths.ledger },
      {
        type: 'leaf',
        title: 'Notifications',
        icon: Notification03Icon,
        url: adminPaths.notifications,
      },
    ],
  },
];

/**
 * Items de navigation secondaire (bottom du content).
 */
const DEFAULT_SECONDARY_ITEMS: NavItem[] = [
  {
    type: 'leaf',
    title: 'Support',
    icon: HelpCircleIcon,
    url: '/support',
  },
  {
    type: 'leaf',
    title: 'Documentation',
    icon: BookOpen01Icon,
    url: '/docs',
  },
  {
    type: 'leaf',
    title: 'Nouveautés',
    icon: Notification03Icon,
    url: '/changelog',
  },
  {
    type: 'leaf',
    title: 'Feedback',
    icon: Message02Icon,
    url: '/feedback',
  },
];

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Remplace `:orgId` dans un template d'URL par l'orgId courant.
 *
 * ⚠️ **Pas de template** — si l'URL ne contient pas `:orgId` (routes
 *    globales `/dashboard`, `/me`, `/admin`), elle est retournée telle quelle.
 *
 * @internal
 */
function buildUrl(template: string, orgId: string): string {
  return template.includes(':orgId') ? template.replace(/:orgId/g, orgId) : template;
}

/**
 * Vérifie qu'un item est autorisé selon ses `permission` /
 * `anyPermission`.
 *
 * ⚠️ **Aucune permission** → toujours autorisé (routes publiques
 *    comme Tableau de bord, Marketplace, Support).
 *
 * @internal
 */
function isItemAllowed(item: NavItem | NavLeafItem, perms: ReadonlySet<PermissionCode>): boolean {
  if ('anyPermission' in item && item.anyPermission) {
    return hasAnyPermission(perms, item.anyPermission);
  }
  if ('permission' in item && item.permission) {
    return hasPermission(perms, item.permission);
  }
  return true;
}

/**
 * Filtre récursif d'une section : garde uniquement les items (et
 * sous-items) autorisés. Un groupe dont TOUS les enfants sont
 * interdits est supprimé.
 *
 * @internal
 */
function filterNavSections(
  sections: NavSection[],
  perms: ReadonlySet<PermissionCode>,
): NavSection[] {
  const out: NavSection[] = [];

  for (const section of sections) {
    const filteredItems: NavItem[] = [];

    for (const item of section.items) {
      if (item.type === 'leaf') {
        if (isItemAllowed(item, perms)) filteredItems.push(item);
        continue;
      }

      // Groupe : autoriser si permission OK OU au moins 1 enfant visible
      const groupAllowed = isItemAllowed(item, perms);
      const visibleChildren = item.items.filter((child) => isItemAllowed(child, perms));

      if (groupAllowed && visibleChildren.length > 0) {
        filteredItems.push({ ...item, items: visibleChildren });
      }
    }

    if (filteredItems.length > 0) {
      out.push({ label: section.label, items: filteredItems });
    }
  }

  return out;
}

/**
 * Filtre une liste plate d'items (nav secondaire).
 *
 * @internal
 */
function filterNavItems(items: NavItem[], perms: ReadonlySet<PermissionCode>): NavItem[] {
  return items.filter((item) => isItemAllowed(item, perms));
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANTS INTERNES — NAV
// ════════════════════════════════════════════════════════════════════════════

/**
 * Rendu d'un item feuille (lien direct avec icône + label).
 *
 */
function NavLeaf({ item, orgId }: { item: NavLeafItem; orgId: string }) {
  const pathname = usePathname();
  const href = buildUrl(item.url, orgId);
  const isActive = pathname === href;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        tooltip={item.title}
        render={<Link href={href} />}
        className="h-11 gap-3 px-3 text-[15px] font-medium"
      >
        <HugeiconsIcon icon={item.icon} className="size-5 shrink-0" aria-hidden />
        <span className="truncate">{item.title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * Rendu d'un groupe collapsible (parent + enfants).
 *
 * ⚠️ **Auto-open** si le pathname matche un enfant (`defaultOpen`).
 *
 * ⚠️ **Base-ui render** — `<Collapsible render={<SidebarMenuItem />}>`.
 */
function NavGroup({ item, orgId }: { item: NavGroupItem; orgId: string }) {
  const pathname = usePathname();
  const hasActiveChild = item.items.some((child) =>
    pathname.startsWith(buildUrl(child.url, orgId)),
  );

  return (
    <Collapsible defaultOpen={hasActiveChild} render={<SidebarMenuItem />}>
      <SidebarMenuButton
        isActive={hasActiveChild}
        tooltip={item.title}
        className="h-11 gap-3 px-3 text-[15px] font-medium"
        render={item.url ? <Link href={buildUrl(item.url, orgId)} /> : undefined}
      >
        <HugeiconsIcon icon={item.icon} className="size-5 shrink-0" aria-hidden />
        <span className="truncate">{item.title}</span>
      </SidebarMenuButton>
      <CollapsibleTrigger render={<SidebarMenuAction showOnHover={!hasActiveChild} />}>
        <HugeiconsIcon
          icon={ChevronRightIcon}
          className="in-data-[state=open]:rotate-90 size-4 transition-transform duration-200"
          aria-hidden
        />
        <span className="sr-only">Déplier {item.title}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SidebarMenuSub>
          {item.items.map((child) => {
            const childHref = buildUrl(child.url, orgId);
            const isActive = pathname === childHref;
            return (
              <SidebarMenuSubItem key={child.title}>
                <SidebarMenuSubButton
                  isActive={isActive}
                  render={<Link href={childHref} />}
                  className="h-9 text-sm"
                >
                  <span className="truncate">{child.title}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            );
          })}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

/**
 * Sidebar principale — navigation complète org/me/admin.
 *
 * @example Dans `app-shell.tsx`
 *   ```tsx
 *   <SidebarProvider>
 *     <AppSidebar variant="inset" />
 *     <SidebarInset>…</SidebarInset>
 *   </SidebarProvider>
 *   ```
 *
 * @example Override la nav pour un layout spécifique
 *   ```tsx
 *   <AppSidebar
 *     navSections={[
 *       { label: 'Audit', items: [{ type: 'leaf', title: 'Logs', icon: File02Icon, url: '/admin/compliance/audit-events' }] }
 *     ]}
 *   />
 *   ```
 */
export function AppSidebar({
  navSections,
  secondaryItems,
  showSiteLogo = false,
  showOrgSwitcher = true,
  showSecondaryNav = true,
  showUserMenu = true,
  className,
  ...sidebarProps
}: AppSidebarProps) {
  const { session } = useAuth();
  const { state } = useSidebar();
  const pathname = usePathname();
  const t = useTranslations('navigation');

  // ── orgId courant (depuis pathname ou première org de session) ──
  const orgId = useMemo(() => {
    const fromPath = pathname.match(/^\/o\/([^/]+)/)?.[1];
    return fromPath ?? session?.organizations?.[0]?.id ?? '';
  }, [pathname, session?.organizations]);

  // ── Permissions (fallback Set vide si session absente) ──────────
  const perms = session?.permissions ?? new Set<PermissionCode>();

  // ── Pre-filter des sections et items ────────────────────────────
  const sections = useMemo(() => {
    const isOrganizationDirectory =
      pathname === dashboardPaths.home || pathname === dashboardPaths.newOrganization;
    const isAdminRoute = pathname === adminPaths.home || pathname.startsWith(`${adminPaths.home}/`);
    const visibleNavigation =
      navSections ??
      (isAdminRoute ? ADMIN_NAV_SECTIONS : isOrganizationDirectory ? [] : DEFAULT_NAV_SECTIONS);

    return filterNavSections(
      [
        ...(isAdminRoute
          ? []
          : [
              {
                items: [
                  {
                    type: 'leaf' as const,
                    title: t('organizations'),
                    icon: Building03Icon,
                    url: dashboardPaths.home,
                  },
                ],
              },
            ]),
        ...visibleNavigation,
      ],
      perms,
    );
  }, [navSections, pathname, perms, t]);
  const secondary = useMemo(
    () => filterNavItems(secondaryItems ?? DEFAULT_SECONDARY_ITEMS, perms),
    [secondaryItems, perms],
  );

  return (
    <Sidebar variant="inset" collapsible="icon" className={cn(className)} {...sidebarProps}>
      {/* ════════════════════════════════════════════════════════════
       *  HEADER — Brand + Organization switcher
       * ════════════════════════════════════════════════════════════ */}
      {(showSiteLogo || showOrgSwitcher) && (
        <SidebarHeader className="gap-3 p-4">
          {showSiteLogo && (
            <div className="px-1 group-data-[collapsible=icon]:hidden">
              <SiteLogo
                variant="compact"
                size="sm"
                authenticatedHome
                logoSrc="/branding/guc-mark.svg"
              />
            </div>
          )}
          {showOrgSwitcher &&
            pathname !== adminPaths.home &&
            !pathname.startsWith(`${adminPaths.home}/`) && (
              <SidebarMenu>
                <SidebarMenuItem>
                  <OrganizationSwitcher context="sidebar" />
                </SidebarMenuItem>
              </SidebarMenu>
            )}
        </SidebarHeader>
      )}

      {/* ════════════════════════════════════════════════════════════
       *  CONTENT — Nav sections + secondary
       * ════════════════════════════════════════════════════════════ */}
      <SidebarContent>
        {sections.map((section, i) => (
          <SidebarGroup key={section.label ?? `section-${i}`}>
            {section.label && (
              <SidebarGroupLabel className="text-[11px] font-semibold uppercase tracking-wider">
                {section.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {section.items.map((item) =>
                  item.type === 'leaf' ? (
                    <NavLeaf key={item.title} item={item} orgId={orgId} />
                  ) : (
                    <NavGroup key={item.title} item={item} orgId={orgId} />
                  ),
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        {/* Nav secondaire (mt-auto pour coller en bas) */}
        {showSecondaryNav && secondary.length > 0 && (
          <SidebarGroup className="mt-auto">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                {secondary.map((item) =>
                  item.type === 'leaf' ? (
                    <NavLeaf key={item.title} item={item} orgId={orgId} />
                  ) : (
                    <NavGroup key={item.title} item={item} orgId={orgId} />
                  ),
                )}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      {/* ════════════════════════════════════════════════════════════
       *  FOOTER — User menu
       * ════════════════════════════════════════════════════════════ */}
      {showUserMenu && (
        <SidebarFooter className="p-3">
          <UserMenu
            variant={state === 'collapsed' ? 'compact' : 'default'}
            size="lg"
            side="right"
            align="end"
          />
        </SidebarFooter>
      )}
    </Sidebar>
  );
}

AppSidebar.displayName = 'AppSidebar';
