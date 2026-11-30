'use client';

/**
 * Rôle : Redirige les utilisateurs disposant de droits plateforme vers
 * l'administration sans produire un redirect RSC intermédiaire. Le layout
 * `(app)` reste monté pendant cette navigation et conserve sa session déjà
 * chargée.
 *
 * Dépend de :
 *   - `useAuth()` pour les permissions hydratées par le layout parent ;
 *   - le routeur next-intl pour garder la locale courante ;
 *   - `RouteLoadingState` pour masquer le dashboard pendant la transition.
 */

import { useEffect, type ReactNode } from 'react';

import { RouteLoadingState } from '@/components/layout/route-loading-state';
import { adminPaths } from '@/lib/constants/routes';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/providers/auth-provider';

/**
 * Gate d'accès au dashboard de sélection.
 *
 * @param props.children - Contenu destiné aux comptes non plateforme.
 * @returns Les enfants ou un indicateur de transition vers l'administration.
 */
export function PlatformDashboardRouteGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session } = useAuth();
  const hasPlatformAccess = (session?.platformPermissions.size ?? 0) > 0;

  useEffect(() => {
    if (hasPlatformAccess) router.replace(adminPaths.home);
  }, [hasPlatformAccess, router]);

  if (hasPlatformAccess) {
    return <RouteLoadingState variant="centered" className="min-h-[50svh]" />;
  }

  return children;
}
