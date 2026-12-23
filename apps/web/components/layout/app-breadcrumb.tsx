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
 *   - `@/lib/constants/routes` (`adminPaths`, `dashboardPaths`, `overlayPath`)
 *   - `@workspace/ui/lib/utils` (`cn`)
 *
 * Utilisé par :
 *   - `components/layout/app-header.tsx` — `<AppBreadcrumb />`
 *
 * Migrations d'origine : aucune (composant de présentation pur).
 */

'use client';

import { Fragment } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@workspace/ui/components/breadcrumb';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@workspace/ui/components/dropdown-menu';
import { Button } from '@workspace/ui/components/button';
import { MoreHorizontalCircle01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, usePathname } from '@/i18n/navigation';
import { usePlatformUser } from '@/features/auth/hooks/platform/use-users';
import { usePlatformOrganization } from '@/features/organizations/hooks/use-platform';
import { useCountry, useTaxAuthority, useTaxCentre } from '@/features/reference/hooks';
import { getLocalizedCountryName } from '@/lib/utils/country';
import {
  ADMIN_USER_SCOPED_RESOURCES,
  adminPaths,
  dashboardPaths,
  overlayPath,
  type AdminUserScopedResource,
} from '@/lib/constants/routes';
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

function isAdminUserScopedResource(
  segment: string | undefined,
): segment is AdminUserScopedResource {
  return ADMIN_USER_SCOPED_RESOURCES.some((resource) => resource === segment);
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
  const locale = useLocale();
  const t = useTranslations('navigation');
  const tSession = useTranslations('auth.userAdministration.sessionDetail');
  const tUserSidebar = useTranslations('auth.userAdministration.sidebar');
  const tOrganizationAudit = useTranslations('admin.organizationAudits');
  const tCountries = useTranslations('admin.reference.countries');
  const tTaxAuthoritySidebar = useTranslations('admin.reference.taxCentres.sidebar');
  const tTaxCentreDetail = useTranslations('admin.reference.taxCentres.detail');
  const tAccessResources = useTranslations('navigation.sidebar.accessControlResources');

  const isCompact = variant === 'compact';
  const rawSegments = pathname.split('/').filter(Boolean);
  const isCountryDetailRoute =
    rawSegments[0] === 'admin' &&
    rawSegments[1] === 'reference' &&
    rawSegments[2] === 'countries' &&
    /^[A-Z]{2}$/i.test(rawSegments[3] ?? '');
  const isScopedTaxCountryRoute =
    rawSegments[0] === 'admin' &&
    ((rawSegments[1] === 'tax' && /^[A-Z]{2}$/i.test(rawSegments[2] ?? '')) ||
      (/^[A-Z]{2}$/i.test(rawSegments[1] ?? '') && rawSegments[2] === 'tax'));
  const isAdminCountryHomeRoute =
    rawSegments[0] === 'admin' &&
    /^[A-Z]{2}$/i.test(rawSegments[1] ?? '') &&
    rawSegments.length === 2;
  const countryCode = isCountryDetailRoute
    ? (rawSegments[3]?.toUpperCase() ?? '')
    : isScopedTaxCountryRoute
      ? ((rawSegments[1] === 'tax'
          ? rawSegments[2]?.toUpperCase()
          : rawSegments[1]?.toUpperCase()) ?? '')
      : isAdminCountryHomeRoute
        ? (rawSegments[1]?.toUpperCase() ?? '')
        : '';
  const isTaxAuthorityDetailRoute =
    rawSegments[0] === 'admin' &&
    rawSegments[1] === 'reference' &&
    rawSegments[2] === 'tax-authorities' &&
    rawSegments.length === 4 &&
    isOpaqueId(rawSegments[3]);
  const countryQuery = useCountry(countryCode, {
    enabled: isCountryDetailRoute || isScopedTaxCountryRoute || isAdminCountryHomeRoute,
  });
  const isScopedTaxCentresRoute =
    rawSegments[0] === 'admin' &&
    rawSegments[1] === 'reference' &&
    rawSegments[2] === 'tax-authorities' &&
    isOpaqueId(rawSegments[3]) &&
    rawSegments[4] === 'tax-centres';
  const isTaxCentreDetailRoute =
    isScopedTaxCentresRoute && rawSegments.length === 6 && isOpaqueId(rawSegments[5]);
  const scopedTaxAuthorityId = isTaxAuthorityDetailRoute
    ? rawSegments[3]
    : isScopedTaxCentresRoute
      ? rawSegments[3]
      : undefined;
  const scopedTaxAuthority = useTaxAuthority(scopedTaxAuthorityId ?? '', {
    enabled: scopedTaxAuthorityId !== undefined,
  });
  const scopedTaxCentre = useTaxCentre(rawSegments[5] ?? '', {
    enabled: isTaxCentreDetailRoute,
  });
  const isScopedOrganizationRoute =
    rawSegments[0] === 'admin' && rawSegments[1] === 'organizations' && isOpaqueId(rawSegments[2]);
  const scopedOrganizationId = isScopedOrganizationRoute ? rawSegments[2] : undefined;
  const scopedOrganization = usePlatformOrganization(scopedOrganizationId ?? '');
  const isScopedUserResourceRoute =
    rawSegments[0] === 'admin' &&
    rawSegments[1] === 'users' &&
    isOpaqueId(rawSegments[2]) &&
    isAdminUserScopedResource(rawSegments[3]);
  const isRolePermissionsRoute =
    rawSegments[0] === 'admin' &&
    rawSegments[1] === 'access' &&
    rawSegments[2] === 'roles' &&
    isOpaqueId(rawSegments[3]) &&
    rawSegments[4] === 'permissions';
  const scopedUserId = isScopedUserResourceRoute ? rawSegments[2] : undefined;
  const scopedUser = usePlatformUser(scopedUserId ?? '');
  const isOrganizationRoute = rawSegments[0] === 'o' || rawSegments[0] === 'portal';
  const baseSegments = isOrganizationRoute ? rawSegments.slice(0, 2) : [];
  const routeSegments = isOrganizationRoute ? rawSegments.slice(2) : rawSegments;
  const visibleSegments = routeSegments.filter((segment) => !isOpaqueId(segment));
  if (isScopedTaxCentresRoute) {
    const taxAuthoritiesIndex = visibleSegments.indexOf('tax-authorities');
    if (taxAuthoritiesIndex >= 0) {
      visibleSegments.splice(taxAuthoritiesIndex + 1, 0, 'taxAuthorityName');
    }
    const taxCentresIndex = visibleSegments.indexOf('tax-centres');
    if (isTaxCentreDetailRoute && taxCentresIndex >= 0)
      visibleSegments.splice(taxCentresIndex + 1, 0, 'taxCentreName');
  }

  if (isTaxAuthorityDetailRoute) {
    const taxAuthoritiesIndex = visibleSegments.indexOf('tax-authorities');
    if (taxAuthoritiesIndex >= 0) {
      visibleSegments.splice(taxAuthoritiesIndex + 1, 0, 'taxAuthorityName');
    }
  }

  if (isScopedUserResourceRoute) {
    const usersIndex = visibleSegments.indexOf('users');
    if (usersIndex >= 0) {
      visibleSegments.splice(usersIndex + 1, 0, 'userName');
    }
  }

  if (isScopedOrganizationRoute) {
    const organizationsIndex = visibleSegments.indexOf('organizations');
    if (organizationsIndex >= 0) {
      visibleSegments.splice(organizationsIndex + 1, 0, 'organizationName');
    }
  }

  if (pathname === dashboardPaths.home) {
    visibleSegments.splice(0, visibleSegments.length, 'organizations');
  } else if (pathname === dashboardPaths.newOrganization) {
    visibleSegments.splice(0, visibleSegments.length, 'organizations', 'newOrganization');
  }

  if (visibleSegments.length === 0) {
    visibleSegments.push('home');
  }

  const lastRouteSegment = routeSegments.at(-1);
  const listSegmentIndex = isScopedUserResourceRoute
    ? visibleSegments.indexOf('users')
    : isScopedOrganizationRoute
      ? visibleSegments.indexOf('organizations')
      : isTaxAuthorityDetailRoute
        ? visibleSegments.indexOf('tax-authorities')
        : isScopedTaxCentresRoute
          ? visibleSegments.indexOf('tax-centres')
          : isRolePermissionsRoute
            ? visibleSegments.indexOf('roles')
            : isCountryDetailRoute
              ? visibleSegments.length - 2
              : pathname === dashboardPaths.newOrganization
                ? 0
                : lastRouteSegment === 'new'
                  ? visibleSegments.length - 2
                  : isOpaqueId(lastRouteSegment)
                    ? visibleSegments.length - 1
                    : -1;

  const breadcrumbItems = visibleSegments.map((segment, index) => {
    const label =
      pathname === dashboardPaths.newOrganization && index === 1
        ? translateSegment('newOrganization', t, routeSegments)
        : (isCountryDetailRoute || isScopedTaxCountryRoute || isAdminCountryHomeRoute) &&
            segment.toUpperCase() === countryCode
          ? countryQuery.data
            ? getLocalizedCountryName(
                countryCode,
                locale,
                locale.startsWith('fr') ? countryQuery.data.nameFr : countryQuery.data.nameEn,
              )
            : countryQuery.isPending
              ? tCountries('detail.loadingName')
              : countryQuery.isError
                ? tCountries('detail.loadError')
                : tCountries('detail.notFound')
          : segment === 'reference'
            ? t('sidebar.reference')
            : segment === 'access'
              ? t('sidebar.accessControl')
              : segment === 'tax-authorities'
                ? t('sidebar.taxAuthorities')
                : segment === 'tax-centres'
                  ? t('sidebar.taxCentres')
                  : segment === 'taxAuthorityName'
                    ? (scopedTaxAuthority.data?.name ??
                      (scopedTaxAuthority.isPending
                        ? tTaxAuthoritySidebar('loading')
                        : scopedTaxAuthority.isError
                          ? tTaxAuthoritySidebar('error')
                          : tTaxAuthoritySidebar('title')))
                    : segment === 'countries'
                      ? t('sidebar.countries')
                      : segment === 'roles'
                        ? tAccessResources('roles.title')
                        : segment === 'permissions' && isScopedUserResourceRoute
                          ? tUserSidebar('permissions')
                          : segment === 'permissions'
                            ? tAccessResources('permissions.title')
                            : segment === 'grants'
                              ? tAccessResources('grants.title')
                              : segment === 'admin'
                                ? t('sidebar.sections.administration')
                                : segment === 'new'
                                  ? t('new')
                                  : segment === 'users' && isScopedUserResourceRoute
                                    ? tUserSidebar('users')
                                    : segment === 'organizations' && isScopedOrganizationRoute
                                      ? t('sidebar.sections.organization')
                                      : segment === 'organizationName' && scopedOrganizationId
                                        ? (scopedOrganization.data?.legalName ??
                                          (scopedOrganization.isPending
                                            ? tOrganizationAudit('organizations.detail.loading')
                                            : tOrganizationAudit('organizations.detail.loadError')))
                                        : segment === 'userName' && scopedUserId
                                          ? (scopedUser.data?.fullName ?? tUserSidebar('loading'))
                                          : segment === 'sessions' && isScopedUserResourceRoute
                                            ? tUserSidebar('sessions')
                                            : segment === 'consents' && isScopedUserResourceRoute
                                              ? tUserSidebar('consents')
                                              : segment === 'devices' && isScopedUserResourceRoute
                                                ? tUserSidebar('devices')
                                                : segment === 'mfa-factors' &&
                                                    isScopedUserResourceRoute
                                                  ? tUserSidebar('mfaFactors')
                                                  : segment === 'oauth-identities' &&
                                                      isScopedUserResourceRoute
                                                    ? tUserSidebar('oauthIdentities')
                                                    : segment === 'session'
                                                      ? tSession('title')
                                                      : segment === 'taxCentreName'
                                                        ? (scopedTaxCentre.data?.name ??
                                                          (scopedTaxCentre.isPending
                                                            ? tTaxCentreDetail('loadingName')
                                                            : scopedTaxCentre.isError
                                                              ? tTaxCentreDetail('loadError')
                                                              : tTaxCentreDetail('notFound')))
                                                        : translateSegment(
                                                            segment,
                                                            t,
                                                            routeSegments,
                                                          );
    const canNavigateToList =
      index === listSegmentIndex ||
      (isScopedUserResourceRoute && segment === 'userName') ||
      (isScopedOrganizationRoute && segment === 'organizationName') ||
      (isTaxAuthorityDetailRoute && segment === 'tax-authorities') ||
      (isScopedTaxCentresRoute &&
        (segment === 'tax-authorities' ||
          segment === 'taxAuthorityName' ||
          segment === 'tax-centres'));
    const routePrefix = [...baseSegments, ...routeSegments.slice(0, index + 1)];
    const href =
      pathname === dashboardPaths.newOrganization
        ? dashboardPaths.home
        : isScopedOrganizationRoute && segment === 'organizations'
          ? adminPaths.organizations
          : scopedOrganizationId && segment === 'organizationName'
            ? overlayPath(adminPaths.organizations, {
                mode: 'view',
                id: scopedOrganizationId,
              })
            : isScopedUserResourceRoute && segment === 'users'
              ? adminPaths.users
              : isRolePermissionsRoute && segment === 'roles'
                ? adminPaths.roles
                : isScopedTaxCentresRoute && segment === 'tax-authorities'
                  ? adminPaths.referenceTaxAuthorities
                  : scopedTaxAuthorityId && segment === 'taxAuthorityName'
                    ? adminPaths.referenceTaxAuthorities
                    : scopedTaxAuthorityId && segment === 'tax-centres'
                      ? adminPaths.referenceTaxCentresForAuthority(scopedTaxAuthorityId)
                      : scopedUserId && segment === 'userName'
                        ? overlayPath(adminPaths.users, { mode: 'view', id: scopedUserId })
                        : scopedUserId && isAdminUserScopedResource(segment)
                          ? adminPaths.userResourceForUser(scopedUserId, segment)
                          : `/${routePrefix.join('/')}`;

    return {
      segment,
      index,
      label,
      isCurrent: index === visibleSegments.length - 1,
      canNavigateToList,
      href,
    };
  });

  const currentBreadcrumb = breadcrumbItems.at(-1)!;

  return (
    <Breadcrumb className={cn('min-w-0', className)}>
      <div className="flex min-w-0 max-w-full items-center gap-1 md:hidden">
        {breadcrumbItems.length > 1 && (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('breadcrumbMore')}
                    className="shrink-0"
                  >
                    <HugeiconsIcon icon={MoreHorizontalCircle01Icon} aria-hidden />
                  </Button>
                }
              />
              <DropdownMenuContent align="start" className="w-[min(20rem,calc(100vw-2rem))]">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t('breadcrumbMore')}</DropdownMenuLabel>
                  {breadcrumbItems.slice(0, -1).map((item) =>
                    item.canNavigateToList ? (
                      <DropdownMenuItem
                        key={`${item.segment}-${item.index}`}
                        render={<Link href={item.href} />}
                        className="max-w-full"
                      >
                        <span className="truncate">{item.label}</span>
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem
                        key={`${item.segment}-${item.index}`}
                        disabled
                        className="max-w-full"
                      >
                        <span className="truncate">{item.label}</span>
                      </DropdownMenuItem>
                    ),
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <BreadcrumbSeparator className="shrink-0" />
          </>
        )}
        <BreadcrumbPage
          className={cn(
            'min-w-0 truncate font-medium',
            'max-w-[calc(100vw-13rem)]',
            isCompact ? 'text-sm' : 'text-base',
          )}
          title={currentBreadcrumb.label}
        >
          {currentBreadcrumb.label}
        </BreadcrumbPage>
      </div>
      <BreadcrumbList className="hidden min-w-0 flex-nowrap gap-1.5 overflow-hidden md:flex">
        {breadcrumbItems.map((item) => (
          <Fragment key={`${item.segment}-${item.index}`}>
            {item.index > 0 && <BreadcrumbSeparator className="text-muted-foreground shrink-0" />}
            <BreadcrumbItem className="min-w-0 shrink">
              {item.isCurrent && !item.canNavigateToList ? (
                <BreadcrumbPage
                  className={cn(
                    'max-w-full truncate font-medium',
                    isCompact ? 'text-sm' : 'text-base',
                  )}
                  title={item.label}
                >
                  {item.label}
                </BreadcrumbPage>
              ) : item.canNavigateToList ? (
                <BreadcrumbLink
                  render={<Link href={item.href} />}
                  className={cn('truncate', isCompact ? 'text-sm' : 'text-base')}
                >
                  {item.label}
                </BreadcrumbLink>
              ) : (
                <span className="text-muted-foreground truncate">{item.label}</span>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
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
function translateSegment(
  segment: string,
  t: ReturnType<typeof useTranslations>,
  routeSegments: string[],
): string {
  const aliases: Record<string, string> = {
    'accounting-categories': 'sidebar.adminAccountingCategories',
    'accounting-plans': 'sidebar.accountPlans',
    'api-rate-limit-policies': 'sidebar.apiRateLimitPolicies',
    'app-credentials': 'sidebar.appCredentials',
    'app-listings': 'sidebar.appListings',
    'app-plans': 'sidebar.appPlans',
    'app-versions': 'sidebar.appVersions',
    'audit-events': 'sidebar.auditEvents',
    'extension-points': 'sidebar.extensionPoints',
    'integration-capabilities': 'sidebar.integrationCapabilities',
    'integration-capability-types': 'sidebar.integrationCapabilityTypes',
    'integration-connections': 'sidebar.integrationConnections',
    'integration-exchanges': 'sidebar.integrationExchanges',
    'integration-health': 'sidebar.integrationHealth',
    'integration-inbound-events': 'sidebar.integrationInboundEvents',
    'integration-plans': 'sidebar.integrationPlans',
    'integration-providers': 'sidebar.integrationProviders',
    'integration-subscriptions': 'sidebar.integrationSubscriptions',
    'ledger-accounts': 'sidebar.adminLedgerAccounts',
    'marketplace-attributes': 'sidebar.adminMarketplaceAttributes',
    'marketplace-categories': 'sidebar.adminMarketplaceCategories',
    'marketplace-product-types': 'sidebar.adminMarketplaceProductTypes',
    'marketplace-published': 'sidebar.adminMarketplacePublished',
    'marketplace-suggestions': 'sidebar.adminMarketplaceSuggestions',
    'message-templates': 'sidebar.messageTemplates',
    'obligation-types': 'sidebar.taxObligationTypes',
    'payment-providers': 'sidebar.paymentProviders',
    'rate-limit-policies': 'sidebar.apiRateLimitPolicies',
    'retention-policies': 'sidebar.retentionPolicies',
    regimes: 'sidebar.taxRegimes',
    'rule-sets': 'sidebar.taxRuleSets',
    'rule-test-cases': 'sidebar.taxRuleTestCases',
    'test-cases': 'sidebar.taxRuleTestCases',
    calculators: 'sidebar.taxCalculators',
    'tax-calculators': 'sidebar.taxCalculators',
    rules: 'sidebar.taxRules',
    'support-ticket-messages': 'sidebar.supportTicketMessages',
    'support-tickets': 'sidebar.supportTickets',
    'tax-obligation-types': 'sidebar.taxObligationTypes',
    'tax-regimes': 'sidebar.taxRegimes',
    'tax-rule-sets': 'sidebar.taxRuleSets',
    'tax-rule-test-cases': 'sidebar.taxRuleTestCases',
    'tax-rules': 'sidebar.taxRules',
    'webhook-topics': 'sidebar.webhookTopics',
    'app-platform': 'sidebar.sections.appPlatform',
    me: 'sidebar.personalSpace',
    'regime-assignments': 'regimeAssignments',
  };
  const alias =
    segment === 'plans'
      ? routeSegments.includes('integrations')
        ? 'sidebar.integrationPlans'
        : routeSegments.includes('app-platform')
          ? 'sidebar.appPlans'
          : 'sidebar.accountPlans'
      : aliases[segment];
  const camelCaseSegment = segment.replace(/-([a-z0-9])/g, (_, character: string) =>
    character.toUpperCase(),
  );
  const translation = t as unknown as ((key: string) => string) & {
    has: (key: string) => boolean;
  };
  const candidates = [
    alias,
    `sidebar.${camelCaseSegment}`,
    `sidebar.sections.${camelCaseSegment}`,
    camelCaseSegment,
    segment,
  ].filter((key): key is string => key !== undefined);

  for (const key of candidates) {
    if (translation.has(key)) return translation(key);
  }

  return titleCase(segment);
}
