/**
 * Rôle : affiche la marque GUC, le logo et le nom de l'organisation active
 * avec son sélecteur, puis le nom de la page courante.
 *
 * **2 variants** :
 *
 *   1. **`variant="default"`** — texte `text-base`. Usage :
 *      `app-header` desktop.
 *
 *   2. **`variant="compact"`** — texte `text-sm`. Usage : topbars
 *      denses, pages avec sidebar réduite.
 *
 * ⚠️ Sur les routes d'organisation, le logo et le nom sont rendus par
 *    `OrganizationSwitcher`, qui ouvre le menu partagé de changement
 *    d'espace. Sur les autres routes, aucun sélecteur n'est affiché.
 *
 * ⚠️ La marque GUC est toujours affichée au début du breadcrumb, suivie
 *    d'un séparateur `/` dès qu'un libellé de page ou d'organisation existe.
 *
 * ⚠️ La route `/dashboard/new` utilise le libellé dédié
 *    « Nouvelle organisation », jamais le segment brut « Nouveau ».
 *
 * ⚠️ **SSR-safe** — `usePathname()` retourne la route courante au
 *    rendu serveur (pas de mismatch). `useAuth()` retourne la
 *    session initiale passée par le Server Component parent (via
 *    `<AppProviders initialSession={...}>`). Aucun `window` /
 *    `document`.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/components/layout/site-logo` (`SiteLogo`)
 *   - `@/components/layout/organization-switcher` (`OrganizationSwitcher`)
 *   - `@/i18n/navigation` (`usePathname`)
 *   - `@/providers/auth-provider` (`useAuth`)
 *   - `@workspace/ui/components/breadcrumb` (`Breadcrumb`,
 *     `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbPage`,
 *     `BreadcrumbSeparator`)
 *   - `@/lib/constants/routes` (`dashboardPaths`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<AppBreadcrumb />`
 *     (desktop)
 *   - `app/[locale]/(app)/o/[organizationId]/layout.tsx` — wrap
 *     page header
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { useTranslations } from 'next-intl';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@workspace/ui/components/breadcrumb';
import { usePathname } from '@/i18n/navigation';
import { dashboardPaths } from '@/lib/constants/routes';
import { SiteLogo } from '@/components/layout/site-logo';
import { useAuth } from '@/providers/auth-provider';
import { OrganizationSwitcher } from '@/components/layout/organization-switcher';
import { cn } from '@workspace/ui/lib/utils';

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Variante visuelle du fil d'Ariane.
 */
export type AppBreadcrumbVariant = 'default' | 'compact';

/**
 * Props du `<AppBreadcrumb>`.
 */
export interface AppBreadcrumbProps {
  /**
   * Variante visuelle (défaut `'default'`).
   */
  variant?: AppBreadcrumbVariant;

  /**
   * Classe CSS additionnelle sur le conteneur racine.
   */
  className?: string;
}

// ════════════════════════════════════════════════════════════════════════════
// HELPERS INTERNES
// ════════════════════════════════════════════════════════════════════════════

/**
 * Transforme un segment arbitraire en label lisible.
 * `mon-profil` → `Mon Profil`, `INVOICES` → `Invoices`.
 */
function titleCase(segment: string): string {
  return segment
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Fil d'Ariane concis : marque GUC / organisation sélectionnable / page courante.
 *
 * @example Header desktop (variant default)
 *   ```tsx
 *   <AppBreadcrumb />
 *   // marque GUC / nom de l'organisation / « Facturation »
 *   ```
 *
 * @example Topbar dense (variant compact)
 *   ```tsx
 *   <AppBreadcrumb variant="compact" />
 *   ```
 */
export function AppBreadcrumb({ variant = 'default', className }: AppBreadcrumbProps) {
  const pathname = usePathname();
  const { session } = useAuth();
  const t = useTranslations('navigation');

  const isCompact = variant === 'compact';
  const rawSegments = pathname.split('/').filter(Boolean);
  const routeOrganization =
    rawSegments[0] === 'o' && rawSegments[1]
      ? session?.organizations.find(
          (organization) => organization.id === rawSegments[1] && organization.kind === 'staff',
        )
      : rawSegments[0] === 'portal' && rawSegments[1]
        ? session?.organizations.find(
            (organization) => organization.slug === rawSegments[1] && organization.kind !== 'staff',
          )
        : undefined;
  const activeOrganization = routeOrganization;
  const activeSegment = rawSegments.at(-1);
  const isOrganizationLanding =
    (rawSegments[0] === 'o' && activeSegment === 'dashboard') ||
    (rawSegments[0] === 'portal' && rawSegments.length === 2);
  const pageLabel =
    pathname === dashboardPaths.home &&
    (session?.organizations.length ?? 0) > 0 &&
    !activeOrganization
      ? null
      : pathname === dashboardPaths.newOrganization
        ? translateSegment('newOrganization', t)
        : pathname === dashboardPaths.home
          ? translateSegment('organizations', t)
          : isOrganizationLanding
            ? null
            : activeSegment
              ? translateSegment(activeSegment, t)
              : translateSegment('home', t);
  return (
    <Breadcrumb className={cn(className)}>
      <BreadcrumbList className="flex-nowrap gap-2">
        <BreadcrumbItem className="shrink-0">
          <SiteLogo
            variant="default"
            size="sm"
            authenticatedHome
            logoSrc="/icons/logo.png"
            darkLogoSrc="/icons/logo-dark.png"
          />
        </BreadcrumbItem>
        {(activeOrganization || pageLabel) && (
          <BreadcrumbSeparator className="text-muted-foreground text-xs">/</BreadcrumbSeparator>
        )}
        {activeOrganization && (
          <BreadcrumbItem className="min-w-0">
            <OrganizationSwitcher
              context="header"
              showCreateButton={false}
              className={cn(
                'hover:bg-muted/70 h-10 min-w-0 max-w-[min(52vw,22rem)] justify-start border-0 bg-transparent px-2 shadow-none',
                isCompact ? 'text-sm' : 'text-base',
              )}
            />
          </BreadcrumbItem>
        )}
        {pageLabel && activeOrganization && (
          <BreadcrumbSeparator className="text-muted-foreground text-xs">/</BreadcrumbSeparator>
        )}
        {pageLabel && (
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage
              className={cn('max-w-full truncate font-medium', isCompact ? 'text-sm' : 'text-base')}
            >
              {pageLabel}
            </BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

AppBreadcrumb.displayName = 'AppBreadcrumb';

// ════════════════════════════════════════════════════════════════════════════
// TRADUCTION DES SEGMENTS
// ════════════════════════════════════════════════════════════════════════════

/**
 * Traduit un segment de path en label lisible via `navigation.*`.
 * Fallback : titleCase(segment).
 *
 * @internal
 */
function translateSegment(segment: string, t: ReturnType<typeof useTranslations>): string {
  const fallbacks: Record<string, string> = {
    home: 'Accueil',
    me: 'Mon espace',
    admin: 'Administration',
    platform: 'Plateforme',
    dashboard: 'Tableau de bord',
    invoices: 'Facturation',
    profile: 'Mon profil',
    sessions: 'Sessions',
    devices: 'Appareils',
    preferences: 'Préférences',
    security: 'Sécurité',
    organizations: 'Organisations',
    marketplace: 'Marketplace',
    audit: 'Audit',
    settings: 'Paramètres',
    members: 'Membres',
    users: 'Utilisateurs',
    roles: 'Rôles',
    permissions: 'Permissions',
    support: 'Support',
    about: 'À propos',
    features: 'Fonctionnalités',
    login: 'Connexion',
    register: 'Inscription',
    'password-reset': 'Réinitialiser le mot de passe',
    verify: 'Vérification',
    mfa: 'Double authentification',
    newOrganization: 'Nouvelle organisation',
    new: 'Nouveau',
    edit: 'Modifier',
    create: 'Créer',
  };

  try {
    return (t as any).has(segment)
      ? (t as any)(segment)
      : (fallbacks[segment] ?? titleCase(segment));
  } catch {
    return fallbacks[segment] ?? titleCase(segment);
  }
}
