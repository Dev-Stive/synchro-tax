'use client';

/**
 * Error boundary du segment authentifié. Réutilise l'écran d'erreur localisé
 * tout en restant sous le layout de session qui fournit son contexte.
 */
import LocaleError, { type LocaleErrorProps } from '../error';
import { usePathname } from '@/i18n/navigation';
import { adminPaths, dashboardPaths } from '@/lib/constants/routes';
import { currentOrganizationPath } from '@/lib/utils/organization-path';
import { useAuth } from '@/providers/auth-provider';

/** Affiche le fallback commun pour les erreurs des pages authentifiées. */
export default function AuthenticatedAppError(props: LocaleErrorProps) {
  const { session } = useAuth();
  const pathname = usePathname();
  const routeOrganizationId = pathname.match(/^\/o\/([^/]+)/)?.[1];
  const routeOrganization = routeOrganizationId
    ? session?.organizations.find((organization) => organization.id === routeOrganizationId)
    : undefined;
  const homeHref =
    (pathname === adminPaths.home || pathname.startsWith(`${adminPaths.home}/`)
      ? adminPaths.home
      : null) ??
    (routeOrganization
      ? currentOrganizationPath(session?.organizations ?? [], routeOrganization.id)
      : null) ??
    currentOrganizationPath(session?.organizations ?? [], session?.currentOrganizationId) ??
    dashboardPaths.home;

  return <LocaleError {...props} homeHref={homeHref} />;
}
