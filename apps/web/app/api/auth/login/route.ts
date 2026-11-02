/**
 * Rôle : BFF login : relaie POST /v1/auth/login vers NestJS, pose le cookie httpOnly guc_session depuis Set-Cookie, retourne user + permissions au client.
 *
 * Dépend de :
 *   - apps/web/lib/api/server.ts
 *
 * À implémenter :
 *   - export async function POST(req: NextRequest)
 *
 * À respecter :
 *   - Ne JAMAIS exposer le JWT au client — seulement user + permissions.
 *   - Cookie : HttpOnly, Secure (prod), SameSite=Lax, Path=/.
 *   - Rotate le session token à chaque login.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** BFF login — relaie POST /v1/auth/login et pose le cookie httpOnly. */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${apiUrl}/v1/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'accept-language': req.headers.get('accept-language') ?? 'fr',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const out = NextResponse.json(data, { status: res.status });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) out.headers.set('set-cookie', setCookie);
  return out;
}
