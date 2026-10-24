/**
 * Rôle : BFF refresh : rotation silencieuse du session token. Appelé toutes les 15 min ou sur 401. Retourne 204 si succès.
 *
 * Dépend de :
 *   - apps/web/lib/api/server.ts
 *
 * À implémenter :
 *   - export async function POST(req: NextRequest)
 *
 * À respecter :
 *   - Rotation : nouveau token, ancien révoqué (fenêtre de 30 s).
 *   - Échec → 401 et clear cookie (déconnexion forcée).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** BFF refresh — rotation silencieuse du token (204 ou 401). */
export async function POST(req: NextRequest) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const res = await fetch(`${apiUrl}/v1/auth/refresh`, {
    method: 'POST',
    headers: { cookie: req.headers.get('cookie') || '' },
  });
  if (!res.ok) {
    const out = NextResponse.json({ ok: false }, { status: 401 });
    out.cookies.set('guc_session', '', { path: '/', maxAge: 0 });
    return out;
  }
  const out = new NextResponse(null, { status: 204 });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) out.headers.set('set-cookie', setCookie);
  return out;
}
