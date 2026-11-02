/**
 * Rôle : Client fetch côté serveur (Server Components, BFF). Transmet le cookie httpOnly depuis next/headers. Gère les redirections 401.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * À implémenter :
 *   - export async function serverFetch<T>(path, init?): Promise<T>
 *
 * À respecter :
 *   - Utilise cookies() de next/headers pour récupérer guc_session.
 *   - Sur 401 : redirect() vers /fr/login (côté serveur).
 *   - Ne JAMAIS exposer le cookie dans la réponse.
 */
/**
 * Client API côté serveur (Server Components, BFF).
 *
 * - Lit le cookie httpOnly guc_session depuis next/headers
 * - Sur 401 : redirige vers /fr/login côté serveur
 * - cache() React : 1 appel par requête HTTP (déduplication)
 */

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { ApiError, type ProblemDetail } from './errors';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export interface ServerFetchInit extends Omit<RequestInit, 'body'> {
  /** Corps de la requête (sérialisé en JSON). */
  body?: unknown;
  /** Locale pour la redirection 401. */
  locale?: string;
  /** Redirige sur 401 (défaut : true). */
  redirectOn401?: boolean;
}

/**
 * Requête fetch côté serveur (Server Component, BFF).
 *
 * @param path Chemin relatif (/v1/...) ou URL absolue
 * @param init Options (body, locale, redirectOn401)
 * @returns Données parsées (T)
 * @throws ApiError si la réponse n'est pas 2xx (et pas 401)
 */
export const serverFetch = cache(
  async <T>(path: string, init: ServerFetchInit = {}): Promise<T> => {
    const cookieStore = await cookies();
    const session = cookieStore.get('guc_session')?.value;
    const url = path.startsWith('http') ? path : `${API_URL}${path}`;
    const headers = new Headers(init.headers);

    if (init.locale && !headers.has('accept-language')) {
      headers.set('accept-language', init.locale);
    }
    if (!headers.has('content-type') && init.body !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (session) {
      headers.set('cookie', `guc_session=${session}`);
    }

    const res = await fetch(url, {
      ...init,
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });

    if (res.status === 401 && init.redirectOn401 !== false) {
      redirect(`/${init.locale || 'fr'}/login`);
    }
    if (res.status === 204) {
      return undefined as T;
    }

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/problem+json')
      ? ((await res.json()) as ProblemDetail)
      : contentType.includes('application/json')
        ? await res.json()
        : await res.text();

    if (!res.ok) {
      throw new ApiError(
        typeof data === 'object' && data !== null
          ? (data as ProblemDetail)
          : { type: 'about:blank', title: res.statusText, status: res.status },
      );
    }
    return data as T;
  },
);
