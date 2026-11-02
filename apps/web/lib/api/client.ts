/**
 * Rôle : Client fetch navigateur vers NestJS. Cookies (credentials: 'include'), Idempotency-Key (uuid v4 sur POST), traduction des erreurs RFC 9457 en ApiError.
 *
 * Dépend de :
 *   - packages/contracts/src/index.ts
 *
 * À implémenter :
 *   - export async function apiFetch<T>(path, init?): Promise<T>
 *   - export const api = { get, post, patch, delete }
 *
 * À respecter :
 *   - credentials: 'include' pour que le cookie httpOnly soit envoyé.
 *   - Idempotency-Key régénéré à chaque POST.
 *   - Timeout 15 s (AbortSignal.timeout).
 */
/**
 * Client API navigateur (Browser runtime).
 *
 * - credentials: 'include' pour envoyer le cookie httpOnly guc_session
 * - Idempotency-Key (uuid v4) sur tout POST
 * - Timeout 15 s (AbortSignal.timeout)
 * - Traduction des erreurs RFC 9457 en ApiError
 */

import { ApiError, type ProblemDetail } from './errors';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Génère une clé d'idempotence (uuid v4).
 *
 * @returns UUID v4 (fallback : timestamp + random)
 */
function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface ApiFetchInit extends Omit<RequestInit, 'body'> {
  /** Corps de la requête (sérialisé en JSON). */
  body?: unknown;
  /** Clé d'idempotence (générée si absente sur POST). */
  idempotencyKey?: string;
  /** Timeout en ms (défaut : 15000). */
  timeoutMs?: number;
}

/**
 * Requête fetch typée vers l'API NestJS.
 *
 * @param path Chemin relatif (/v1/...) ou URL absolue
 * @param init Options (body, method, headers, idempotencyKey, timeoutMs)
 * @returns Données parsées (T)
 * @throws ApiError si la réponse n'est pas 2xx
 */
export async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const url = path.startsWith('http') ? path : `${API_URL}${path}`;
  const headers = new Headers(init.headers);

  if (!headers.has('accept-language') && typeof document !== 'undefined') {
    const locale = document.documentElement.lang.split('-')[0];
    if (locale) headers.set('accept-language', locale);
  }
  if (!headers.has('content-type') && init.body !== undefined) {
    headers.set('content-type', 'application/json');
  }
  if (method === 'POST' && !headers.has('idempotency-key')) {
    headers.set('idempotency-key', init.idempotencyKey || newIdempotencyKey());
  }

  const res = await fetch(url, {
    ...init,
    method,
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: 'include',
    signal: AbortSignal.timeout(init.timeoutMs ?? 15000),
  });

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
}

/** Helpers raccourcis pour chaque verbe HTTP. */
export const api = {
  get: <T>(path: string) => apiFetch<T>(path, { method: 'GET' }),
  post: <T>(path: string, body: unknown, idemKey?: string) =>
    apiFetch<T>(path, { method: 'POST', body, idempotencyKey: idemKey }),
  patch: <T>(path: string, body: unknown) => apiFetch<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => apiFetch<T>(path, { method: 'DELETE' }),
};
