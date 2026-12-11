/**
 * Rôle : **Sidebar principale de l'app** — navigation complète
 * org-scoped, "me" et "admin", avec sous-panneaux de navigation,
 * gating par permissions (`PermissionGate` + `hasPermission`),
 * sections header (sélecteur d'organisation) / content (nav principale
 * + secondaire) / footer (user menu).
 *
 * **Structure shadcn Sidebar block** (navigation compacte) :
 *
 *   ```
 *     Sidebar variant="sidebar"
 *     ├── SidebarHeader (p-4 space-y-3)
 *     │   └── OrganizationSwitcher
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
 *   └── SidebarFooter (p-2)
 *       └── UserMenu (size="md", side="right" desktop / "top" mobile)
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
 *    `<DropdownMenuTrigger>` (dans les composants enfants).
 *
 * ⚠️ **Groupes de navigation** — les entrées avec `items` ouvrent un
 *    panneau de sous-navigation latéral, de même largeur que la sidebar.
 *    Les groupes imbriqués s'affichent dans ce même panneau avec un retour
 *    vers leur parent. L'ouverture est animée et respecte la réduction
 *    des animations.
 *
 * ⚠️ **Fond des items** — les entrées inactives restent neutres.
 *    Le lien actif et le parent d'un enfant actif reprennent le fond
 *    de surface `bg-background`.
 *
 * ⚠️ **Active state** — détecté via `usePathname()`. Comparaison
 *    comparaison de route avec frontière de segment pour que les pages
 *    de détail restent rattachées à leur entrée de navigation.
 *
 * ⚠️ **Sidebar collapsed (icon-only)** — en mode `collapsible="icon"`,
 *    les libellés disparaissent, seuls les icônes restent.
 *    `tooltip={item.title}` sur chaque `SidebarMenuButton` affiche
 *    le libellé au hover. **Ne PAS retirer `tooltip`** — sans lui,
 *    l'utilisateur ne connaît pas la destination des icônes.
 *
 * ⚠️ **Mobile** — `SidebarProvider` (dans `app-shell.tsx`) transforme
 *    automatiquement la sidebar en Sheet overlay sur mobile. Le
 *    sélecteur d'organisation est aussi rendu dans ce Sheet.
 *
 * ⚠️ **`variant="sidebar"`** — sidebar pleine hauteur à gauche du
 *    contenu. Le `app-shell` utilise `<SidebarProvider>` et place le
 *    header de page dans `<SidebarInset>`.
 *
 * ⚠️ **`useAuth()` — session nullable** — pendant l'hydratation ou
 *    une 401, `session` peut être `null`. Le composant rend une
 *    sidebar vide (juste le brand + nav secondaire) sans crash. Les
 *    permissions sont traitées comme `new Set()` (aucun item gated
 *    ne s'affiche).
 *
 * ⚠️ **`useTranslations` — clés nav** — chaque libellé prédéfini est
 *    traduit par `navigation.sidebar.<key>`. Les configurations
 *    personnalisées sans `translationKey` gardent leur titre fourni.
 *
 * Dépend de :
 *   - `react` (`useMemo`)
 *   - `next-intl` (`useLocale`, `useTranslations`)
 *   - `framer-motion` (`AnimatePresence`, `motion`, `useReducedMotion`)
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
 *     `SidebarGroupContent`, `SidebarHeader`, `SidebarMenu`,
 *     `SidebarMenuButton`, `SidebarMenuItem`, `SidebarSeparator`)
 *   - `@hugeicons/core-free-icons` (`ArrowLeft01Icon`, `Home01Icon`, `ChartHistogramIcon`,
 *     `BookOpen01Icon`, `File02Icon`, `CheckmarkCircle02Icon`,
 *     `Wallet02Icon`, `Store01Icon`, `Building03Icon`,
 *     `UserMultiple02Icon`, `Shield01Icon`, `Settings01Icon`,
 *     `ChevronDownIcon`, `HelpCircleIcon`, `Message02Icon`,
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

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft01Icon,
  BookOpen01Icon,
  Building03Icon,
  ChartHistogramIcon,
  CheckmarkCircle02Icon,
  ChevronDownIcon,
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
import {
  adminPaths,
  dashboardPaths,
  mePaths,
  orgPaths,
  partnerPaths,
} from '@/lib/constants/routes';
import { PERMISSION, type PermissionCode } from '@/lib/constants/permissions';
import { useAuth } from '@/providers/auth-provider';
import { appPartnersApi } from '@/features/app-partners/api';
import { Avatar, AvatarFallback, AvatarImage } from '@workspace/ui/components/avatar';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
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
  /** Titre affiché (traduit via `navigation.sidebar.<key>` si configuré). */
  title: string;
  /** Clé de traduction dans `navigation.sidebar`, si le libellé est prédéfini. */
  translationKey?: SidebarTranslationKey;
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
  /** Toutes les permissions listées sont requises (ET logique). */
  allPermissions?: readonly PermissionCode[];
  /**
   * Permissions alternatives (OU logique). Si fourni, ignoré si
   * `permission` présent.
   */
  anyPermission?: readonly PermissionCode[];
  /** Ouvre le parcours de publication Marketplace avant d'accéder à l'accueil. */
  /**
   * Badge numérique (ex. compteur de tâches). Non implémenté en v1
   * — stub pour compat future.
   */
  badge?: number;
}

/**
 * Groupe de navigation — parent avec sous-items, éventuellement imbriqués.
 */
export interface NavGroupItem {
  /** Discriminant. */
  type: 'group';
  /** Titre du groupe (parent). */
  title: string;
  /** Clé de traduction dans `navigation.sidebar`, si le libellé est prédéfini. */
  translationKey?: SidebarTranslationKey;
  /** Icône du groupe. */
  icon: IconSvgElement;
  /**
   * URL du premier écran du groupe. Elle sert aussi d'identifiant stable
   * pour le sous-panneau; les destinations restent celles des sous-items.
   */
  url?: string;
  /**
   * Permission requise pour AFFICHER le groupe. Ignoré si
   * `items` contient au moins un item autorisé (le groupe est
   * visible si au moins un enfant l'est).
   */
  permission?: PermissionCode;
  /** Toutes les permissions listées sont requises (ET logique). */
  allPermissions?: readonly PermissionCode[];
  /** Sous-items, éventuellement groupés sur plusieurs niveaux. */
  items: NavItem[];
}

/**
 * Union discriminée — item de nav (feuille ou groupe).
 */
export type NavItem = NavLeafItem | NavGroupItem;

/**
 * Section de navigation dont les items sont séparés visuellement.
 */
export interface NavSection {
  /**
   * Libellé de compatibilité et d'identification. Il n'est pas affiché;
   * les sections sont distinguées par un séparateur.
   */
  label?: string;
  /** Clé de traduction dans `navigation.sidebar`, si la section est prédéfinie. */
  labelTranslationKey?: SidebarTranslationKey;
  /** Items de la section. */
  items: NavItem[];
}

type SidebarTranslationKey =
  | 'dashboard'
  | 'reports'
  | 'sections.operations'
  | 'sections.management'
  | 'accounting'
  | 'entries'
  | 'categories'
  | 'businessParties'
  | 'periods'
  | 'documents'
  | 'treasury'
  | 'ledger'
  | 'payroll'
  | 'countries'
  | 'currencies'
  | 'locales'
  | 'exchangeRates'
  | 'identifierSchemes'
  | 'taxAuthorities'
  | 'taxCentres'
  | 'permissions'
  | 'rolePermissions'
  | 'platformRoleAssignments'
  | 'platformRoleAssignments'
  | 'taxRules'
  | 'taxRegimes'
  | 'taxRuleSets'
  | 'taxObligationTypes'
  | 'taxRuleTestCases'
  | 'integrationProviders'
  | 'integrationCapabilityTypes'
  | 'appListings'
  | 'extensionPoints'
  | 'appPlans'
  | 'appVersions'
  | 'appCredentials'
  | 'apiScopes'
  | 'webhookTopics'
  | 'apiRateLimitPolicies'
  | 'supportTickets'
  | 'supportTicketMessages'
  | 'auditEvents'
  | 'retentionPolicies'
  | 'accountPlans'
  | 'paymentProviders'
  | 'messageTemplates'
  | 'invoicing'
  | 'invoices'
  | 'declarations'
  | 'cases'
  | 'payments'
  | 'sections.marketplace'
  | 'marketplaceHome'
  | 'marketplace'
  | 'partnerWorkspace'
  | 'publicationRequests'
  | 'publicationSettings'
  | 'catalog'
  | 'products'
  | 'sections.organization'
  | 'settings'
  | 'overview'
  | 'members'
  | 'roles'
  | 'identifiers'
  | 'branding'
  | 'sections.administration'
  | 'users'
  | 'sessions'
  | 'consents'
  | 'organizations'
  | 'accessControl'
  | 'reference'
  | 'tax'
  | 'integrations'
  | 'applications'
  | 'support'
  | 'compliance'
  | 'notifications'
  | 'documentation'
  | 'whatsNew'
  | 'feedback'
  | 'sections.personal'
  | 'sections.security'
  | 'personalSpace'
  | 'personalSpaceDescription'
  | 'profile'
  | 'security'
  | 'securityDescription'
  | 'preferences'
  | 'preferencesDescription'
  | 'devices'
  | 'mfaFactors'
  | 'notificationPreferences'
  | 'dataRequests'
  | 'connectedAccounts'
  | 'sessionsDescription'
  | 'devicesDescription'
  | 'notificationsDescription'
  | 'privacyDescription'
  | 'accountsDescription'
  | 'profileDescription'
  | 'email'
  | 'phone'
  | 'password'
  | 'account'
  | 'toggleGroup';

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

  /** Afficher le logo de marque dans l'en-tête de la sidebar (défaut `false`). */
  showSiteLogo?: boolean;

  /**
   * Afficher le sélecteur d'organisation dans la sidebar (défaut `true`).
   */
  showOrgSwitcher?: boolean;

  /**
   * Indique qu'un en-tête global est rendu à côté de la sidebar.
   * Le sous-menu commence sous cet en-tête (défaut `true`).
   */
  showContentHeader?: boolean;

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
    label: '',
    items: [
      {
        type: 'leaf',
        title: 'Tableau de bord',
        translationKey: 'dashboard',
        icon: Home01Icon,
        url: '/o/:orgId/dashboard',
        permission: PERMISSION.ORGANIZATION_READ,
      },
      {
        type: 'leaf',
        title: 'Rapports',
        translationKey: 'reports',
        icon: ChartHistogramIcon,
        url: '/o/:orgId/reports',
        permission: PERMISSION.AUDIT_READ,
      },
    ],
  },
  {
    label: 'Opérations',
    labelTranslationKey: 'sections.operations',
    items: [
      {
        type: 'group',
        title: 'Comptabilité',
        translationKey: 'accounting',
        icon: BookOpen01Icon,
        url: '/o/:orgId/accounting/entries',
        items: [
          {
            type: 'leaf',
            title: 'Écritures',
            translationKey: 'entries',
            icon: File02Icon,
            url: '/o/:orgId/accounting/entries',
            permission: PERMISSION.ACCOUNTING_READ,
          },
          {
            type: 'leaf',
            title: 'Catégories',
            translationKey: 'categories',
            icon: File02Icon,
            url: '/o/:orgId/accounting/categories',
            permission: PERMISSION.ACCOUNTING_READ,
          },
          {
            type: 'leaf',
            title: 'Tiers',
            translationKey: 'businessParties',
            icon: UserMultiple02Icon,
            url: '/o/:orgId/accounting/business-parties',
            permission: PERMISSION.PARTIES_READ,
          },
          {
            type: 'leaf',
            title: 'Périodes',
            translationKey: 'periods',
            icon: File02Icon,
            url: '/o/:orgId/accounting/periods',
            permission: PERMISSION.ACCOUNTING_READ,
          },
        ],
      },
      {
        type: 'group',
        title: 'Facturation',
        translationKey: 'invoicing',
        icon: File02Icon,
        url: '/o/:orgId/invoicing',
        items: [
          {
            type: 'leaf',
            title: 'Factures',
            translationKey: 'invoices',
            icon: File02Icon,
            url: '/o/:orgId/invoicing/invoices',
            permission: PERMISSION.INVOICES_READ,
          },
        ],
      },
      {
        type: 'group',
        title: 'Déclarations',
        translationKey: 'declarations',
        icon: CheckmarkCircle02Icon,
        url: '/o/:orgId/declarations',
        items: [
          {
            type: 'leaf',
            title: 'Dossiers',
            translationKey: 'cases',
            icon: File02Icon,
            url: '/o/:orgId/declarations/declaration-cases',
            permission: PERMISSION.DECLARATIONS_READ,
          },
        ],
      },
      {
        type: 'leaf',
        title: 'Paiements',
        translationKey: 'payments',
        icon: Wallet02Icon,
        url: '/o/:orgId/payments',
        permission: PERMISSION.PAYMENTS_READ,
      },
    ],
  },
  {
    label: 'Marketplace',
    labelTranslationKey: 'sections.marketplace',
    items: [
      {
        type: 'leaf',
        title: 'Applications',
        translationKey: 'applications',
        icon: Store01Icon,
        url: '/o/:orgId/integrations',
        permission: PERMISSION.INTEGRATIONS_MANAGE,
      },
      {
        type: 'group',
        title: 'Catalogue',
        translationKey: 'catalog',
        icon: Store01Icon,
        url: '/o/:orgId/marketplace/catalog-items',
        items: [
          {
            type: 'leaf',
            title: 'Articles',
            translationKey: 'products',
            icon: Store01Icon,
            url: '/o/:orgId/marketplace/catalog-items',
            permission: PERMISSION.MARKETPLACE_READ,
          },
          {
            type: 'leaf',
            title: 'Catégories',
            translationKey: 'categories',
            icon: File02Icon,
            url: '/o/:orgId/marketplace/categories',
            permission: PERMISSION.MARKETPLACE_READ,
          },
        ],
      },
    ],
  },
  {
    label: 'Organisation',
    labelTranslationKey: 'sections.organization',
    items: [
      {
        type: 'group',
        title: 'Paramètres',
        translationKey: 'settings',
        icon: Settings01Icon,
        items: [
          {
            type: 'leaf',
            title: 'Vue d’ensemble',
            translationKey: 'overview',
            icon: Building03Icon,
            url: '/o/:orgId/settings',
            permission: PERMISSION.ORGANIZATION_READ,
          },
          {
            type: 'leaf',
            title: 'Membres',
            translationKey: 'members',
            icon: UserMultiple02Icon,
            url: '/o/:orgId/organizations/organization-memberships',
            permission: PERMISSION.MEMBERS_READ,
          },
          {
            type: 'leaf',
            title: 'Rôles',
            translationKey: 'roles',
            icon: Shield01Icon,
            url: '/o/:orgId/organizations/access-grants',
            permission: PERMISSION.MEMBERS_MANAGE,
          },
          {
            type: 'leaf',
            title: 'Identifiants',
            translationKey: 'identifiers',
            icon: File02Icon,
            url: '/o/:orgId/organizations/organization-identifiers',
            permission: PERMISSION.ORGANIZATION_READ,
          },
          {
            type: 'leaf',
            title: 'Branding',
            translationKey: 'branding',
            icon: Settings01Icon,
            url: '/o/:orgId/settings/branding',
            permission: PERMISSION.ORGANIZATION_UPDATE,
          },
        ],
      },
    ],
  },
  {
    label: 'Gestion',
    labelTranslationKey: 'sections.management',
    items: [
      {
        type: 'leaf',
        title: 'Documents',
        translationKey: 'documents',
        icon: File02Icon,
        url: '/o/:orgId/documents',
        permission: PERMISSION.DOCUMENTS_READ,
      },
      {
        type: 'leaf',
        title: 'Fiscalité',
        translationKey: 'tax',
        icon: CheckmarkCircle02Icon,
        url: '/o/:orgId/tax',
        permission: PERMISSION.TAX_READ,
      },
      {
        type: 'leaf',
        title: 'Trésorerie',
        translationKey: 'treasury',
        icon: Wallet02Icon,
        url: '/o/:orgId/treasury',
        permission: PERMISSION.PAYMENTS_READ,
      },
      {
        type: 'leaf',
        title: 'Grand livre',
        translationKey: 'ledger',
        icon: BookOpen01Icon,
        url: '/o/:orgId/ledger',
        permission: PERMISSION.ACCOUNTING_READ,
      },
      {
        type: 'leaf',
        title: 'Paie',
        translationKey: 'payroll',
        icon: UserMultiple02Icon,
        url: '/o/:orgId/payroll',
        permission: PERMISSION.PAYROLL_READ,
      },
      {
        type: 'leaf',
        title: 'Intégrations',
        translationKey: 'integrations',
        icon: Settings01Icon,
        url: '/o/:orgId/integrations',
        permission: PERMISSION.INTEGRATIONS_MANAGE,
      },
    ],
  },
];

const TAXPAYER_NAV_SECTIONS = DEFAULT_NAV_SECTIONS.filter(
  (section) => section.labelTranslationKey !== 'sections.marketplace',
);

/** Liens de bascule entre les espaces réellement disponibles au compte. */
function getWorkspaceNavigation({
  isAdminRoute,
  isMeRoute,
  isPartnerRoute,
  hasPartnerProfile,
  hasPlatformAccess,
  hasOrganizations,
  isOrganizationRoute,
}: {
  isAdminRoute: boolean;
  isMeRoute: boolean;
  isPartnerRoute: boolean;
  hasPartnerProfile: boolean;
  hasPlatformAccess: boolean;
  hasOrganizations: boolean;
  isOrganizationRoute: boolean;
}): NavSection | null {
  const items: NavItem[] = [];

  if (!isMeRoute) {
    items.push({
      type: 'leaf',
      title: 'Espace personnel',
      translationKey: 'personalSpace',
      icon: UserMultiple02Icon,
      url: mePaths.home,
    });
  }
  if (hasPartnerProfile && !isPartnerRoute) {
    items.push({
      type: 'leaf',
      title: 'Espace partenaire',
      translationKey: 'partnerWorkspace',
      icon: Store01Icon,
      url: partnerPaths.home,
    });
  }
  if (hasPlatformAccess && !isAdminRoute) {
    items.push({
      type: 'leaf',
      title: 'Administration',
      translationKey: 'sections.administration',
      icon: Shield01Icon,
      url: adminPaths.home,
    });
  }
  if (hasOrganizations && !isOrganizationRoute) {
    items.push({
      type: 'leaf',
      title: 'Mes organisations',
      translationKey: 'organizations',
      icon: Building03Icon,
      url: dashboardPaths.home,
    });
  }

  return items.length > 0 ? { label: 'Espaces', items } : null;
}

const PARTNER_NAV_SECTIONS: NavSection[] = [
  {
    labelTranslationKey: 'partnerWorkspace',
    items: [
      {
        type: 'leaf',
        title: 'Tableau de bord',
        translationKey: 'dashboard',
        icon: Home01Icon,
        url: partnerPaths.home,
      },
      {
        type: 'group',
        title: 'Applications',
        translationKey: 'applications',
        icon: Store01Icon,
        url: partnerPaths.apps,
        items: [
          {
            type: 'leaf',
            title: 'Applications',
            translationKey: 'applications',
            icon: Store01Icon,
            url: partnerPaths.apps,
          },
          {
            type: 'leaf',
            title: 'Demandes de publication',
            translationKey: 'publicationRequests',
            icon: CheckmarkCircle02Icon,
            url: partnerPaths.publicationRequests,
          },
        ],
      },
      {
        type: 'leaf',
        title: 'Intégrations',
        translationKey: 'integrations',
        icon: Settings01Icon,
        url: partnerPaths.integrations,
      },
    ],
  },
];

const ADMIN_NAV_SECTIONS: NavSection[] = [
  {
    label: 'Administration',
    labelTranslationKey: 'sections.administration',
    items: [
      {
        type: 'leaf',
        title: 'Tableau de bord',
        translationKey: 'dashboard',
        icon: Home01Icon,
        url: adminPaths.home,
      },
      {
        type: 'group',
        title: 'Utilisateurs',
        translationKey: 'users',
        icon: UserMultiple02Icon,
        items: [
          {
            type: 'leaf',
            title: 'Utilisateurs',
            translationKey: 'users',
            icon: UserMultiple02Icon,
            url: adminPaths.users,
            permission: PERMISSION.PLATFORM_MANAGE_USERS,
          },
          {
            type: 'leaf',
            title: 'Sessions',
            translationKey: 'sessions',
            icon: UserMultiple02Icon,
            url: adminPaths.userSessions,
            permission: PERMISSION.PLATFORM_MANAGE_USERS,
          },
          {
            type: 'leaf',
            title: 'Consentements',
            translationKey: 'consents',
            icon: CheckmarkCircle02Icon,
            url: adminPaths.userConsents,
            permission: PERMISSION.PLATFORM_MANAGE_USERS,
          },
          {
            type: 'leaf',
            title: 'Partenaires éditeurs',
            icon: Store01Icon,
            url: adminPaths.appPartners,
            permission: PERMISSION.PLATFORM_MANAGE_USERS,
          },
        ],
      },
      {
        type: 'leaf',
        title: 'Organisations',
        translationKey: 'organizations',
        icon: Building03Icon,
        url: adminPaths.organizations,
        allPermissions: [PERMISSION.PLATFORM_MANAGE_USERS, PERMISSION.PLATFORM_MANAGE_MARKETPLACE],
      },
      {
        type: 'leaf',
        title: 'Contrôle d’accès',
        translationKey: 'accessControl',
        icon: Shield01Icon,
        url: adminPaths.accessControl,
        permission: PERMISSION.PLATFORM_MANAGE_USERS,
      },
      {
        type: 'leaf',
        title: 'Référentiels',
        translationKey: 'reference',
        icon: File02Icon,
        url: adminPaths.reference,
        permission: PERMISSION.PLATFORM_MANAGE_REFERENCES,
      },
      {
        type: 'leaf',
        title: 'Fiscalité',
        translationKey: 'tax',
        icon: File02Icon,
        url: adminPaths.tax,
        permission: PERMISSION.PLATFORM_VALIDATE_RULES,
      },
      {
        type: 'leaf',
        title: 'Intégrations',
        translationKey: 'integrations',
        icon: Settings01Icon,
        url: adminPaths.integrations,
        permission: PERMISSION.PLATFORM_MANAGE_INTEGRATIONS,
      },
      {
        type: 'leaf',
        title: 'Applications',
        translationKey: 'applications',
        icon: Store01Icon,
        url: adminPaths.appPlatform,
        permission: PERMISSION.PLATFORM_REVIEW_APPS,
      },
      {
        type: 'leaf',
        title: 'Support',
        translationKey: 'support',
        icon: HelpCircleIcon,
        url: adminPaths.support,
        permission: PERMISSION.PLATFORM_HANDLE_SUPPORT,
      },
      {
        type: 'leaf',
        title: 'Conformité',
        translationKey: 'compliance',
        icon: Shield01Icon,
        url: adminPaths.compliance,
        permission: PERMISSION.PLATFORM_READ_AUDIT,
      },
      {
        type: 'leaf',
        title: 'Paiements',
        translationKey: 'payments',
        icon: Wallet02Icon,
        url: adminPaths.payments,
        permission: PERMISSION.PLATFORM_MANAGE_REFERENCES,
      },
      {
        type: 'leaf',
        title: 'Comptabilité',
        translationKey: 'accounting',
        icon: BookOpen01Icon,
        url: adminPaths.ledger,
        permission: PERMISSION.PLATFORM_READ_AUDIT,
      },
      {
        type: 'leaf',
        title: 'Notifications',
        translationKey: 'notifications',
        icon: Notification03Icon,
        url: adminPaths.notifications,
        permission: PERMISSION.PLATFORM_HANDLE_SUPPORT,
      },
    ],
  },
];

const ME_NAV_SECTIONS: NavSection[] = [
  {
    label: 'Espace personnel',
    labelTranslationKey: 'sections.personal',
    items: [
      {
        type: 'leaf',
        title: 'Mon espace',
        translationKey: 'personalSpace',
        icon: Home01Icon,
        url: mePaths.home,
      },
      {
        type: 'leaf',
        title: 'Profil',
        translationKey: 'profile',
        icon: UserMultiple02Icon,
        url: mePaths.profile,
      },
      {
        type: 'leaf',
        title: 'Préférences',
        translationKey: 'preferences',
        icon: Settings01Icon,
        url: mePaths.preferences,
      },
      {
        type: 'leaf',
        title: 'Notifications',
        translationKey: 'notifications',
        icon: Notification03Icon,
        url: mePaths.notifications,
      },
      {
        type: 'leaf',
        title: 'Préférences de notification',
        translationKey: 'notificationPreferences',
        icon: Notification03Icon,
        url: mePaths.notificationPreferences,
      },
    ],
  },
  {
    label: 'Sécurité et confidentialité',
    labelTranslationKey: 'sections.security',
    items: [
      {
        type: 'group',
        title: 'Sécurité',
        translationKey: 'security',
        icon: Shield01Icon,
        items: [
          {
            type: 'leaf',
            title: 'E-mail',
            translationKey: 'email',
            icon: File02Icon,
            url: mePaths.securityEmail,
          },
          {
            type: 'leaf',
            title: 'Téléphone',
            translationKey: 'phone',
            icon: File02Icon,
            url: mePaths.securityPhone,
          },
          {
            type: 'leaf',
            title: 'Mot de passe',
            translationKey: 'password',
            icon: Shield01Icon,
            url: mePaths.securityPassword,
          },
          {
            type: 'leaf',
            title: 'Authentification multifacteur',
            translationKey: 'mfaFactors',
            icon: Shield01Icon,
            url: mePaths.mfaFactors,
          },
        ],
      },
      {
        type: 'leaf',
        title: 'Sessions actives',
        translationKey: 'sessions',
        icon: UserMultiple02Icon,
        url: mePaths.sessions,
      },
      {
        type: 'leaf',
        title: 'Appareils',
        translationKey: 'devices',
        icon: UserMultiple02Icon,
        url: mePaths.devices,
      },
      {
        type: 'leaf',
        title: 'Consentements',
        translationKey: 'consents',
        icon: CheckmarkCircle02Icon,
        url: mePaths.userConsents,
      },
      {
        type: 'leaf',
        title: 'Demandes de données',
        translationKey: 'dataRequests',
        icon: File02Icon,
        url: mePaths.dataRequests,
      },
      {
        type: 'leaf',
        title: 'Comptes connectés',
        translationKey: 'connectedAccounts',
        icon: UserMultiple02Icon,
        url: mePaths.oauthIdentities,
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
    translationKey: 'support',
    icon: HelpCircleIcon,
    url: '/support',
  },
  {
    type: 'leaf',
    title: 'Documentation',
    translationKey: 'documentation',
    icon: BookOpen01Icon,
    url: '/docs',
  },
  {
    type: 'leaf',
    title: 'Nouveautés',
    translationKey: 'whatsNew',
    icon: Notification03Icon,
    url: '/changelog',
  },
  {
    type: 'leaf',
    title: 'Feedback',
    translationKey: 'feedback',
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
  if ('allPermissions' in item && item.allPermissions) {
    return item.allPermissions.every((permission) => hasPermission(perms, permission));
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
  return sections.flatMap((section) => {
    const items = filterNavItems(section.items, perms);
    return items.length > 0 ? [{ ...section, items }] : [];
  });
}

/**
 * Filtre une liste plate d'items (nav secondaire).
 *
 * @internal
 */
function filterNavItems(items: NavItem[], perms: ReadonlySet<PermissionCode>): NavItem[] {
  return items.flatMap<NavItem>((item) => {
    if (item.type === 'leaf') {
      return isItemAllowed(item, perms) ? [item] : [];
    }

    if (!isItemAllowed(item, perms)) return [];
    const children = filterNavItems(item.items, perms);
    return children.length > 0 ? [{ ...item, items: children }] : [];
  });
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
  const tSidebar = useTranslations('navigation.sidebar');
  const { isMobile, setOpenMobile } = useSidebar();
  const href = buildUrl(item.url, orgId);
  const isActive = pathname === href || pathname.startsWith(`${href}/`);
  const title = item.translationKey ? tSidebar(item.translationKey) : item.title;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={isActive}
        tooltip={title}
        render={<Link href={href} />}
        onClick={() => {
          if (isMobile) setOpenMobile(false);
        }}
        className="data-active:bg-background data-active:text-foreground h-9 cursor-pointer gap-2.5 px-2.5 text-sm font-medium"
      >
        <HugeiconsIcon icon={item.icon} className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{title}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * Identifiant stable utilisé pour retrouver un groupe après le filtrage
 * des permissions.
 */
function groupIdentity(item: NavGroupItem): string {
  return item.url ?? item.translationKey ?? item.title;
}

/**
 * Vérifie récursivement si un item contient la route courante.
 */
function isNavigationItemActive(item: NavItem, pathname: string, orgId: string): boolean {
  if (item.type === 'group') {
    return item.items.some((child) => isNavigationItemActive(child, pathname, orgId));
  }

  const href = buildUrl(item.url, orgId);
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Renvoie le chemin de groupes contenant la route courante.
 */
function findActiveGroupPath(items: NavItem[], pathname: string, orgId: string): string[] | null {
  for (const item of items) {
    if (item.type !== 'group' || !isNavigationItemActive(item, pathname, orgId)) continue;

    const nestedPath = findActiveGroupPath(item.items, pathname, orgId);
    return [groupIdentity(item), ...(nestedPath ?? [])];
  }

  return null;
}

/**
 * Résout le chemin de groupes actuellement affiché en respectant les
 * items filtrés par permission.
 */
function resolveGroupPath(items: NavItem[], path: string[]): NavGroupItem[] {
  if (path.length === 0) return [];

  const groups: NavGroupItem[] = [];
  let candidates = items;

  for (const identity of path) {
    const group = candidates.find(
      (item): item is NavGroupItem => item.type === 'group' && groupIdentity(item) === identity,
    );
    if (!group) return [];

    groups.push(group);
    candidates = group.items;
  }

  return groups;
}

function readStoredGroupPath(): string[] | null {
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith('guc_sidebar_subnav='))
    ?.slice('guc_sidebar_subnav='.length);
  if (!cookie) return null;

  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(cookie));
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function storeGroupPath(path: string[] | null): void {
  const value = path?.length ? encodeURIComponent(JSON.stringify(path)) : '';
  document.cookie = `guc_sidebar_subnav=${value}; path=/; max-age=${path?.length ? 604800 : 0}; samesite=lax`;
}

/**
 * Bouton parent qui ouvre la sous-navigation latérale.
 */
function NavGroupButton({
  item,
  orgId,
  isOpen,
  onClick,
}: {
  item: NavGroupItem;
  orgId: string;
  isOpen: boolean;
  onClick: () => void;
}) {
  const pathname = usePathname();
  const tSidebar = useTranslations('navigation.sidebar');
  const title = item.translationKey ? tSidebar(item.translationKey) : item.title;
  const hasActiveChild = isNavigationItemActive(item, pathname, orgId);

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        isActive={hasActiveChild || isOpen}
        tooltip={title}
        onClick={onClick}
        className="data-active:bg-background data-active:text-foreground h-9 cursor-pointer gap-2.5 px-2.5 text-sm font-medium"
      >
        <HugeiconsIcon icon={item.icon} className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        <HugeiconsIcon
          icon={ChevronDownIcon}
          className="ms-auto size-3 shrink-0 -rotate-90 transition-transform duration-200 rtl:rotate-90"
          strokeWidth={2.5}
          aria-hidden
        />
        <span className="sr-only">{tSidebar('toggleGroup', { title })}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function NavigationMenu({
  items,
  orgId,
  groupPath,
  onOpenGroup,
}: {
  items: NavItem[];
  orgId: string;
  groupPath: string[];
  onOpenGroup: (item: NavGroupItem) => void;
}) {
  return (
    <SidebarMenu className="gap-1">
      {items.map((item) =>
        item.type === 'leaf' ? (
          <NavLeaf key={item.title} item={item} orgId={orgId} />
        ) : (
          <NavGroupButton
            key={groupIdentity(item)}
            item={item}
            orgId={orgId}
            isOpen={groupPath.includes(groupIdentity(item))}
            onClick={() => onOpenGroup(item)}
          />
        ),
      )}
    </SidebarMenu>
  );
}

function SidebarScrollContent({ children }: { children: ReactNode }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false });

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const updateEdges = () => {
      const maxScrollTop = viewport.scrollHeight - viewport.clientHeight;
      setEdges((current) => {
        const next = {
          top: viewport.scrollTop > 1,
          bottom: maxScrollTop - viewport.scrollTop > 1,
        };
        return current.top === next.top && current.bottom === next.bottom ? current : next;
      });
    };

    updateEdges();
    viewport.addEventListener('scroll', updateEdges, { passive: true });

    const resizeObserver = new ResizeObserver(updateEdges);
    resizeObserver.observe(viewport);
    resizeObserver.observe(content);

    return () => {
      viewport.removeEventListener('scroll', updateEdges);
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div className="relative min-h-0 flex-1">
      <SidebarContent ref={viewportRef} className="h-full flex-1 gap-1 py-1">
        <div ref={contentRef}>{children}</div>
      </SidebarContent>
      <div
        aria-hidden="true"
        className={cn(
          'from-sidebar bg-linear-to-b pointer-events-none absolute inset-x-0 top-0 z-10 h-5 to-transparent transition-opacity duration-200 group-data-[collapsible=icon]:hidden motion-reduce:transition-none',
          edges.top ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'from-sidebar bg-linear-to-t pointer-events-none absolute inset-x-0 bottom-0 z-10 h-7 to-transparent transition-opacity duration-200 group-data-[collapsible=icon]:hidden motion-reduce:transition-none',
          edges.bottom ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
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
 *     <AppSidebar variant="sidebar" />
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
  showContentHeader = true,
  showSecondaryNav = true,
  showUserMenu = true,
  className,
  ...sidebarProps
}: AppSidebarProps) {
  const { session } = useAuth();
  const { state, isMobile, setOpen, registerOnClose } = useSidebar();
  const pathname = usePathname();
  const locale = useLocale();
  const prefersReducedMotion = useReducedMotion();
  const tSidebar = useTranslations('navigation.sidebar');
  const tCommon = useTranslations('common');
  const [requestedGroupPath, setRequestedGroupPath] = useState<string[] | null | undefined>(
    undefined,
  );
  const [extensionExiting, setExtensionExiting] = useState(false);
  const hasRestoredGroupPath = useRef(false);
  const previousPathname = useRef(pathname);
  const isRtl = locale === 'ar';
  const isAdminRoute = pathname === adminPaths.home || pathname.startsWith(`${adminPaths.home}/`);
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
  const isOrganizationDirectory =
    pathname === dashboardPaths.home || pathname === dashboardPaths.newOrganization;
  const isOrganizationRoute = /^\/o\/[^/]+/.test(pathname);
  const showSidebarHeader =
    showSiteLogo ||
    isOrganizationDirectory ||
    isMeRoute ||
    isPartnerRoute ||
    (showOrgSwitcher && !isAdminRoute && !isMeRoute);

  const staffOrganization = useMemo(() => {
    if (!session) return undefined;

    return (
      session.organizations.find(
        (organization) =>
          organization.kind === 'staff' && organization.id === session.currentOrganizationId,
      ) ?? session.organizations.find((organization) => organization.kind === 'staff')
    );
  }, [session]);
  const personalOrganizationId = staffOrganization?.id;

  // ── orgId courant (depuis pathname ou organisation staff active) ──
  const orgId = useMemo(() => {
    const fromPath = pathname.match(/^\/o\/([^/]+)/)?.[1];
    return fromPath ?? personalOrganizationId ?? session?.organizations?.[0]?.id ?? '';
  }, [pathname, personalOrganizationId, session?.organizations]);

  // ── Permissions (fallback Set vide si session absente) ──────────
  const perms = useMemo(() => {
    if (!session) return new Set<PermissionCode>();
    if (isAdminRoute) return session.platformPermissions;
    if (isMeRoute) return new Set<PermissionCode>();
    return new Set(session.organizationPermissions[orgId] ?? []);
  }, [isAdminRoute, isMeRoute, orgId, session]);

  // ── Pre-filter des sections et items ────────────────────────────
  const sections = useMemo(() => {
    let visibleNavigation = navSections;
    if (!visibleNavigation) {
      if (isAdminRoute) visibleNavigation = ADMIN_NAV_SECTIONS;
      else if (isPartnerRoute) visibleNavigation = PARTNER_NAV_SECTIONS;
      else if (isMeRoute) visibleNavigation = ME_NAV_SECTIONS;
      else if (isOrganizationDirectory) visibleNavigation = [];
      else visibleNavigation = TAXPAYER_NAV_SECTIONS;
    }

    const filteredNavigation = filterNavSections(visibleNavigation, perms);
    const workspaceNavigation = navSections
      ? null
      : getWorkspaceNavigation({
          isAdminRoute,
          isMeRoute,
          isPartnerRoute,
          hasPartnerProfile: Boolean(partnerProfile.data),
          hasPlatformAccess: Boolean(session?.platformPermissions.size),
          hasOrganizations: Boolean(
            session?.organizations.some((organization) => organization.kind === 'staff'),
          ),
          isOrganizationRoute,
        });
    return workspaceNavigation ? [...filteredNavigation, workspaceNavigation] : filteredNavigation;
  }, [
    isAdminRoute,
    isMeRoute,
    isPartnerRoute,
    isOrganizationDirectory,
    isOrganizationRoute,
    navSections,
    partnerProfile.data,
    perms,
    session?.platformPermissions.size,
    session?.organizations,
  ]);
  const secondary = useMemo(
    () => filterNavItems(secondaryItems ?? DEFAULT_SECONDARY_ITEMS, perms),
    [secondaryItems, perms],
  );
  const navigationItems = useMemo(
    () => [...sections.flatMap((section) => section.items), ...secondary],
    [sections, secondary],
  );
  const activeGroupPath = useMemo(
    () => findActiveGroupPath(navigationItems, pathname, orgId),
    [navigationItems, orgId, pathname],
  );
  const groupPath = requestedGroupPath === undefined ? (activeGroupPath ?? []) : requestedGroupPath;
  const resolvedGroupPath = resolveGroupPath(navigationItems, groupPath ?? []);
  const resolvedGroupIds = resolvedGroupPath.map(groupIdentity);
  const activeGroup = resolvedGroupPath.at(-1);
  const activeGroupTitle = activeGroup
    ? activeGroup.translationKey
      ? tSidebar(activeGroup.translationKey)
      : activeGroup.title
    : '';
  const animationDuration = prefersReducedMotion ? 0 : 0.24;

  const updateGroupPath = useCallback(
    (path: string[] | null) => {
      setRequestedGroupPath(path);
      setExtensionExiting(path?.length ? false : Boolean(activeGroup) && state !== 'collapsed');
      storeGroupPath(path);
    },
    [activeGroup, state],
  );

  const clearGroupPath = useCallback(() => {
    setRequestedGroupPath(null);
    setExtensionExiting(false);
    storeGroupPath(null);
  }, []);

  const openTopLevelGroup = useCallback(
    (item: NavGroupItem) => {
      const identity = groupIdentity(item);
      if (!isMobile && state === 'collapsed') {
        setOpen(true);
        updateGroupPath([identity]);
        return;
      }

      updateGroupPath(resolvedGroupIds[0] === identity ? null : [identity]);
    },
    [isMobile, resolvedGroupIds, setOpen, state, updateGroupPath],
  );

  const openNestedGroup = useCallback(
    (item: NavGroupItem) => {
      if (!isMobile && state === 'collapsed') setOpen(true);
      updateGroupPath([...resolvedGroupIds, groupIdentity(item)]);
    },
    [isMobile, resolvedGroupIds, setOpen, state, updateGroupPath],
  );

  useEffect(() => {
    return registerOnClose(clearGroupPath);
  }, [clearGroupPath, registerOnClose]);

  useEffect(() => {
    if (hasRestoredGroupPath.current) return;
    hasRestoredGroupPath.current = true;

    const storedPath = readStoredGroupPath();
    const initialPath = state === 'collapsed' ? null : (activeGroupPath ?? storedPath);
    const resolvedPath = initialPath ? resolveGroupPath(navigationItems, initialPath) : [];
    const validPath =
      initialPath && resolvedPath.length === initialPath.length ? initialPath : null;

    setRequestedGroupPath(validPath);
    storeGroupPath(validPath);
  }, [activeGroupPath, navigationItems, state]);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    updateGroupPath(state === 'collapsed' ? null : activeGroupPath);
  }, [activeGroupPath, pathname, state, updateGroupPath]);

  useEffect(() => {
    if (!activeGroup) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') updateGroupPath(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeGroup, updateGroupPath]);

  return (
    <Sidebar
      {...sidebarProps}
      variant="sidebar"
      collapsible="icon"
      extensionOpen={
        !isMobile && state !== 'collapsed' && (extensionExiting || Boolean(activeGroup))
      }
      className={cn(className)}
    >
      <div className="flex h-full min-h-0 flex-row">
        <div
          className={cn(
            'relative z-10 flex h-full min-h-0 shrink-0 flex-col',
            isMobile
              ? 'w-full'
              : 'w-(--sidebar-width) group-data-[collapsible=icon]:w-(--sidebar-width-icon)',
          )}
        >
          {/* ════════════════════════════════════════════════════════════
           *  HEADER — Brand + Organization switcher
           * ════════════════════════════════════════════════════════════ */}
          {showSidebarHeader && (
            <SidebarHeader className="border-sidebar-border h-14 shrink-0 gap-0 border-b p-0">
              {isMeRoute ? (
                <SidebarMenu className="w-full">
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      tooltip={
                        staffOrganization
                          ? `${tSidebar('dashboard')} · ${staffOrganization.displayName}`
                          : tSidebar('dashboard')
                      }
                      render={
                        <Link
                          href={
                            personalOrganizationId
                              ? orgPaths(personalOrganizationId).dashboard
                              : session?.platformPermissions.size
                                ? adminPaths.home
                                : dashboardPaths.home
                          }
                        />
                      }
                      className="h-auto min-h-12 gap-2.5 px-2.5 py-1.5 text-sm font-medium"
                    >
                      <HugeiconsIcon
                        icon={ArrowLeft01Icon}
                        className="size-4 shrink-0"
                        aria-hidden
                      />
                      <span className="grid min-w-0 flex-1 leading-tight">
                        <span className="truncate">{tSidebar('dashboard')}</span>
                        {staffOrganization && (
                          <span className="mt-1 flex min-w-0 items-center gap-1.5">
                            <Avatar className="size-4 shrink-0 rounded-sm">
                              {staffOrganization.logoUrl && (
                                <AvatarImage src={staffOrganization.logoUrl} alt="" />
                              )}
                              <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground rounded-sm text-[7px] font-semibold">
                                {staffOrganization.displayName
                                  .trim()
                                  .split(/\s+/)
                                  .slice(0, 2)
                                  .map((part) => part[0])
                                  .join('')
                                  .toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-muted-foreground truncate text-[10px] font-normal">
                              {staffOrganization.displayName}
                            </span>
                          </span>
                        )}
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              ) : (
                (showSiteLogo || isOrganizationDirectory) && (
                  <Link
                    href={dashboardPaths.home}
                    aria-label={tCommon('appName')}
                    className="flex h-full w-full items-center gap-2 px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
                  >
                    <SiteLogo
                      href={null}
                      variant="default"
                      size="sm"
                      logoSrc="/icons/logo.png"
                      darkLogoSrc="/icons/logo-dark.png"
                      markClassName="group-data-[collapsible=icon]:!size-9"
                    />
                  </Link>
                )
              )}
              {showOrgSwitcher && !isAdminRoute && !isMeRoute && !isOrganizationDirectory && (
                <SidebarMenu className="h-full w-full">
                  <SidebarMenuItem className="h-full">
                    <OrganizationSwitcher
                      variant={!isMobile && state === 'collapsed' ? 'minimal' : 'default'}
                    />
                  </SidebarMenuItem>
                </SidebarMenu>
              )}
            </SidebarHeader>
          )}

          {/* ════════════════════════════════════════════════════════════
           *  CONTENT — Nav sections + secondary
           * ════════════════════════════════════════════════════════════ */}
          <SidebarScrollContent>
            {isMobile && activeGroup ? (
              <>
                <header className="border-sidebar-border bg-sidebar sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b px-2.5">
                  <button
                    type="button"
                    aria-label={tCommon('actions.back')}
                    onClick={() =>
                      updateGroupPath(
                        resolvedGroupIds.length > 1 ? resolvedGroupIds.slice(0, -1) : null,
                      )
                    }
                    className="hover:bg-sidebar-accent focus-visible:ring-ring flex size-8 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2"
                  >
                    <HugeiconsIcon
                      icon={ArrowLeft01Icon}
                      className={cn('size-4', isRtl && 'rotate-180')}
                      aria-hidden
                    />
                  </button>
                  <h2 className="min-w-0 truncate text-sm font-semibold">{activeGroupTitle}</h2>
                </header>
                <SidebarGroup className="py-1">
                  <SidebarGroupContent>
                    <NavigationMenu
                      items={activeGroup.items}
                      orgId={orgId}
                      groupPath={resolvedGroupIds}
                      onOpenGroup={openNestedGroup}
                    />
                  </SidebarGroupContent>
                </SidebarGroup>
              </>
            ) : (
              sections.map((section, i) => (
                <div key={section.labelTranslationKey ?? section.label ?? `section-${i}`}>
                  {i > 0 && <SidebarSeparator className="mx-3 my-1 opacity-70" />}
                  <SidebarGroup className="py-1">
                    <SidebarGroupContent>
                      <NavigationMenu
                        items={section.items}
                        orgId={orgId}
                        groupPath={resolvedGroupIds}
                        onOpenGroup={openTopLevelGroup}
                      />
                    </SidebarGroupContent>
                  </SidebarGroup>
                </div>
              ))
            )}
          </SidebarScrollContent>

          {/* ════════════════════════════════════════════════════════════
           *  FOOTER — User menu
           * ════════════════════════════════════════════════════════════ */}
          {showUserMenu && (
            <SidebarFooter className="border-t-sidebar-border border-t p-2">
              {/* Nav secondaire (mt-auto pour coller en bas) */}
              {showSecondaryNav && secondary.length > 0 && !(isMobile && activeGroup) && (
                <SidebarGroup className="mt-auto px-0 py-0.5">
                  <SidebarGroupContent>
                    <NavigationMenu
                      items={secondary}
                      orgId={orgId}
                      groupPath={resolvedGroupIds}
                      onOpenGroup={openTopLevelGroup}
                    />
                  </SidebarGroupContent>
                </SidebarGroup>
              )}
              <UserMenu
                variant={state === 'collapsed' ? 'compact' : 'default'}
                size="md"
                side={isMobile ? 'top' : 'right'}
                align={isMobile ? 'start' : 'end'}
                className="bg-background/30 hover:bg-background hover:text-foreground rounded-full"
              />
            </SidebarFooter>
          )}
        </div>
        {!isMobile && state !== 'collapsed' && (
          <AnimatePresence
            initial={false}
            onExitComplete={() => {
              setExtensionExiting(false);
            }}
          >
            {activeGroup && (
              <motion.aside
                key="sidebar-subnavigation"
                aria-label={activeGroupTitle}
                className={cn(
                  'bg-sidebar text-sidebar-foreground border-sidebar-border w-(--sidebar-width) relative z-0 flex shrink-0 flex-col overflow-hidden border-s',
                  showContentHeader || showSidebarHeader ? 'mt-14 h-[calc(100%-3.5rem)]' : 'h-full',
                )}
                initial={{ x: prefersReducedMotion ? 0 : isRtl ? 20 : -20 }}
                animate={{ x: 0 }}
                exit={{ x: prefersReducedMotion ? 0 : isRtl ? 20 : -20 }}
                transition={{ duration: animationDuration, ease: 'easeOut' }}
              >
                <header className="border-sidebar-border flex h-12 shrink-0 items-center gap-2 border-b px-2.5">
                  <button
                    type="button"
                    aria-label={tCommon('actions.back')}
                    onClick={() =>
                      updateGroupPath(
                        resolvedGroupIds.length > 1 ? resolvedGroupIds.slice(0, -1) : null,
                      )
                    }
                    className="hover:bg-sidebar-accent focus-visible:ring-ring flex size-8 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2"
                  >
                    <HugeiconsIcon
                      icon={ArrowLeft01Icon}
                      className={cn('size-4', isRtl && 'rotate-180')}
                      aria-hidden
                    />
                  </button>
                  <h2 className="min-w-0 truncate text-sm font-semibold">{activeGroupTitle}</h2>
                </header>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={resolvedGroupIds.join('/')}
                    className="flex min-h-0 flex-1 flex-col"
                    initial={{ x: prefersReducedMotion ? 0 : isRtl ? -12 : 12 }}
                    animate={{ x: 0 }}
                    exit={{ x: prefersReducedMotion ? 0 : isRtl ? 12 : -12 }}
                    transition={{ duration: animationDuration, ease: 'easeOut' }}
                  >
                    <SidebarScrollContent>
                      <SidebarGroup className="py-1">
                        <SidebarGroupContent>
                          <NavigationMenu
                            items={activeGroup.items}
                            orgId={orgId}
                            groupPath={resolvedGroupIds}
                            onOpenGroup={openNestedGroup}
                          />
                        </SidebarGroupContent>
                      </SidebarGroup>
                    </SidebarScrollContent>
                  </motion.div>
                </AnimatePresence>
              </motion.aside>
            )}
          </AnimatePresence>
        )}
      </div>
    </Sidebar>
  );
}

AppSidebar.displayName = 'AppSidebar';
