/**
 * Rôle : affiche le chemin de page courant sous forme de fil d'Ariane.
 *
 * **2 variants** :
 *
 *   1. **`variant="default"`** — texte `text-base`. Usage :
 *      `app-header` desktop.
 *
 *   2. **`variant="compact"`** — texte `text-sm`. Usage : topbars
 *      denses, pages avec sidebar réduite.
 *
 * ⚠️ Les préfixes techniques de tenant (`/o/:id`, `/portal/:slug`)
 *    sont omis : le changement d'organisation reste dans la sidebar.
 *    Les segments de page sont séparés par un chevron et les liens ne
 *    sont créés que pour les listes d'un formulaire ou d'un détail.
 *
 * ⚠️ La route `/dashboard/new` utilise le libellé dédié
 *    « Nouvelle organisation », jamais le segment brut « Nouveau ».
 *
 * ⚠️ **SSR-safe** — `usePathname()` retourne la route courante; le
 *    composant n'accède ni à `window` ni à `document`.
 *
 * Dépend de :
 *   - `next-intl` (`useTranslations`)
 *   - `@/i18n/navigation` (`Link`, `usePathname`)
 *   - `@workspace/ui/components/breadcrumb` (`Breadcrumb`,
 *     `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`,
 *     `BreadcrumbSeparator`)
 *   - `@/lib/constants/routes` (`dashboardPaths`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<AppBreadcrumb />`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { Fragment } from 'react';
import { useTranslations } from 'next-intl';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@workspace/ui/components/breadcrumb';
import { Link, usePathname } from '@/i18n/navigation';
import { dashboardPaths } from '@/lib/constants/routes';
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

function isOpaqueId(segment: string | undefined): boolean {
  return segment !== undefined && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(segment);
}

// ════════════════════════════════════════════════════════════════════════════
// COMPOSANT
// ════════════════════════════════════════════════════════════════════════════

/**
 * Fil d'Ariane construit à partir des segments lisibles du chemin courant.
 *
 * @example Header desktop (variant default)
 *   ```tsx
 *   <AppBreadcrumb />
 *   // « Comptabilité > Écritures comptables > Nouveau »
 *   ```
 *
 * @example Topbar dense (variant compact)
 *   ```tsx
 *   <AppBreadcrumb variant="compact" />
 *   ```
 */
export function AppBreadcrumb({ variant = 'default', className }: AppBreadcrumbProps) {
  const pathname = usePathname();
  const t = useTranslations('navigation');

  const isCompact = variant === 'compact';
  const rawSegments = pathname.split('/').filter(Boolean);
  const isOrganizationRoute = rawSegments[0] === 'o' || rawSegments[0] === 'portal';
  const baseSegments = isOrganizationRoute ? rawSegments.slice(0, 2) : [];
  const routeSegments = isOrganizationRoute ? rawSegments.slice(2) : rawSegments;
  const visibleSegments = routeSegments.filter((segment) => !isOpaqueId(segment));

  if (pathname === dashboardPaths.home) {
    visibleSegments.splice(0, visibleSegments.length, 'organizations');
  } else if (pathname === dashboardPaths.newOrganization) {
    visibleSegments.splice(0, visibleSegments.length, 'organizations', 'newOrganization');
  }

  if (visibleSegments.length === 0) {
    visibleSegments.push('home');
  }

  const lastRouteSegment = routeSegments.at(-1);
  const listSegmentIndex =
    pathname === dashboardPaths.newOrganization
      ? 0
      : lastRouteSegment === 'new'
        ? visibleSegments.length - 2
        : isOpaqueId(lastRouteSegment)
          ? visibleSegments.length - 1
          : -1;
  return (
    <Breadcrumb className={cn(className)}>
      <BreadcrumbList className="min-w-0 flex-nowrap gap-1.5 overflow-hidden">
        {visibleSegments.map((segment, index) => {
          const label =
            pathname === dashboardPaths.newOrganization && index === 1
              ? translateSegment('newOrganization', t)
              : translateSegment(segment, t);
          const isCurrent = index === visibleSegments.length - 1;
          const canNavigateToList = index === listSegmentIndex;
          const routePrefix = [...baseSegments, ...routeSegments.slice(0, index + 1)];
          const href =
            pathname === dashboardPaths.newOrganization
              ? dashboardPaths.home
              : `/${routePrefix.join('/')}`;

          return (
            <Fragment key={`${segment}-${index}`}>
              {index > 0 && <BreadcrumbSeparator className="text-muted-foreground shrink-0" />}
              <BreadcrumbItem className="min-w-0 shrink">
                {isCurrent && !canNavigateToList ? (
                  <BreadcrumbPage
                    className={cn(
                      'max-w-full truncate font-medium',
                      isCompact ? 'text-sm' : 'text-base',
                    )}
                  >
                    {label}
                  </BreadcrumbPage>
                ) : canNavigateToList ? (
                  <BreadcrumbLink
                    render={<Link href={href} />}
                    className={cn('truncate', isCompact ? 'text-sm' : 'text-base')}
                  >
                    {label}
                  </BreadcrumbLink>
                ) : (
                  <span className="text-muted-foreground truncate">{label}</span>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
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
