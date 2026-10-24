/**
 * Rôle : BFF logout : appelle POST /v1/auth/logout vers NestJS (révoque la session en base), efface le cookie guc_session (Set-Cookie vide avec Max-Age=0).
 *
 * Dépend de :
 *   - apps/web/lib/api/server.ts
 *
 * À implémenter :
 *   - export async function POST(req: NextRequest)
 *
 * À respecter :
 *   - Idempotent : succès même si aucune session active.
 *   - Ne pas attendre la réponse API pour effacer le cookie (best-effort).
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/** BFF logout — révoque la session et efface le cookie. */
export async function POST(req: NextRequest) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  await fetch(`${apiUrl}/v1/auth/logout`, {
    method: 'POST',
    headers: { cookie: req.headers.get('cookie') || '' },
  }).catch(() => null);
  const out = NextResponse.json({ ok: true });
  out.cookies.set('guc_session', '', { path: '/', maxAge: 0 });
  return out;
}
