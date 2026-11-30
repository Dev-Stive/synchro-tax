import { NextResponse, type NextRequest } from 'next/server';

import { isMockAuthEnabled, MOCK_ORGANIZATION_ID, MOCK_SESSION_TOKEN } from '@/lib/auth/mock-auth';
import { APP, COOKIE } from '@/lib/constants/config';
import { routing } from '@/i18n/routing';

/** Accès direct à l'espace de démonstration local, sans formulaire de login. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ locale: string }> },
): Promise<NextResponse> {
  const { locale } = await params;
  const safeLocale = routing.locales.includes(locale as (typeof routing.locales)[number])
    ? locale
    : routing.defaultLocale;

  if (!isMockAuthEnabled()) {
    return NextResponse.redirect(new URL(`/${safeLocale}/login`, request.url));
  }

  const response = NextResponse.redirect(
    new URL(`/${safeLocale}/o/${MOCK_ORGANIZATION_ID}/dashboard`, request.url),
  );
  response.cookies.set(COOKIE.sessionName, MOCK_SESSION_TOKEN, {
    httpOnly: true,
    secure: APP.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60,
  });

  return response;
}
