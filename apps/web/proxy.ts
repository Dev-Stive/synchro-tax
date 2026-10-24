/**
 * Rôle : Proxy Next.js 16. Combine négociation de langue + vérification
 * optimiste de session sur routes protégées UNIQUEMENT.
 *
 * ⚠️ **Fix critique** : l'ancienne version inversait la logique
 * (`!isPublic → redirect`). Conséquence : `/fr/xyz` (URL invalide →
 * devrait afficher `global-not-found.tsx`) était redirigée vers login
 * avant que Next.js ne puisse rendre la 404. Même chose pour les
 * erreurs de rendu qui auraient dû déclencher `error.tsx`.
 *
 * La nouvelle logique : on redirige **uniquement** pour les préfixes
 * `/o/*`, `/me/*`, `/platform/*`. Tout le reste (login, landing,
 * URLs invalides, error boundaries) passe → Next.js décide.
 */

import createMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { routing } from './i18n/routing';

/** Préfixes de routes protégées (sans locale). */
const PROTECTED_PREFIXES = ['/o', '/me', '/platform'] as const;

const intlMiddleware = createMiddleware(routing);

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(fr|en|es|pt|ar)(\/.*)?$/);
  if (!match) return pathname;
  return match[2] ?? '/';
}

function isProtectedPath(relativePath: string): boolean {
  return PROTECTED_PREFIXES.some((p) => relativePath === p || relativePath.startsWith(`${p}/`));
}

export function proxy(request: NextRequest) {
  // 1. Négociation de langue (peut rediriger `/` → `/fr`)
  const response = intlMiddleware(request);
  if (response.headers.has('location')) return response;

  // 2. Chemins non protégés → Next.js décide (page, 404, error)
  const { pathname } = request.nextUrl;
  const relativePath = stripLocale(pathname);
  if (!isProtectedPath(relativePath)) return response;

  // 3. Route protégée sans session → login
  if (!request.cookies.has('guc_session')) {
    const locale = pathname.split('/')[1] || routing.defaultLocale;
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/login`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
