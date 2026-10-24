/**
 * Rôle : Health check simple du frontend (pour load balancer).
 *
 * À implémenter :
 *   - export async function GET()
 */
import { NextResponse } from 'next/server';

/** Health check minimal pour le load balancer. */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'web',
    timestamp: new Date().toISOString(),
  });
}
