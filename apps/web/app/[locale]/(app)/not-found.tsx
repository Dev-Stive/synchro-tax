'use client';

/**
 * État introuvable du segment authentifié. Réutilise l'écran localisé sous
 * le layout qui fournit le contexte de session et le footer partagé.
 */
import { useAuth } from '@/providers/auth-provider';
import { currentOrganizationPath } from '@/lib/utils/organization-path';
import { adminPaths, dashboardPaths } from '@/lib/constants/routes';

import LocaleNotFound from '../not-found';

/** Affiche le fallback commun lorsqu'une ressource authentifiée est absente. */
export default function AuthenticatedAppNotFound() {
  const { session } = useAuth();
  const homeHref = session?.platformPermissions.size
    ? adminPaths.home
    : (currentOrganizationPath(session?.organizations ?? [], session?.currentOrganizationId) ??
      dashboardPaths.home);

  return <LocaleNotFound homeHref={homeHref} />;
}
