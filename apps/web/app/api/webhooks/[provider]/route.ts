/**
 * Rôle : Webhook entrant générique — relaie vers NestJS /v1/webhooks/{provider}.
 *
 * Ressources DB touchées : integration_inbound_events
 *
 * À implémenter :
 *   - export async function POST(req, { params })
 *
 * À respecter :
 *   - La vérification de signature se fait côté NestJS.
 *
 * Migrations d'origine : 0015_integration_routing
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Webhook entrant générique — relaie vers l'API NestJS.
 * Le provider est lu depuis le segment dynamique [provider].
 * ⚠️ La vérification de signature se fait côté NestJS.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  const apiUrl =
    process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const body = await req.text();
  const res = await fetch(`${apiUrl}/v1/webhooks/${provider}`, {
    method: 'POST',
    headers: {
      'content-type': req.headers.get('content-type') || 'application/json',
      'x-provider-signature': req.headers.get('x-provider-signature') || '',
    },
    body,
  });
  const data = await res.json().catch(() => ({}));
  return NextResponse.json(data, { status: res.status });
}
