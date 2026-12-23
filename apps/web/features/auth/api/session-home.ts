/**
 * Rôle : Résout la destination authentifiée via le BFF afin que les flows
 * client ne renvoient pas silencieusement l'utilisateur vers la landing.
 */
import { ApiError } from '@/lib/api/errors';

/**
 * Charge la destination de la session courante.
 *
 * @param locale Locale utilisée par le BFF pour calculer la destination.
 * @returns La route authentifiée, ou `null` si le BFF ne voit pas de session.
 * @throws Si le BFF échoue ou renvoie une destination invalide.
 */
export async function fetchAuthenticatedHomePath(locale: string): Promise<string | null> {
  const response = await fetch(`/api/auth/session/home?locale=${encodeURIComponent(locale)}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new Error('Session home endpoint returned an invalid response.');
  }

  if (
    !response.ok ||
    typeof payload !== 'object' ||
    payload === null ||
    !('homePath' in payload) ||
    (typeof payload.homePath !== 'string' && payload.homePath !== null)
  ) {
    if (typeof payload === 'object' && payload !== null) {
      const errorPayload = payload as {
        error?: unknown;
        correlationId?: unknown;
      };
      if (
        response.status === 503 &&
        (errorPayload.error === 'backend_unavailable' ||
          errorPayload.error === 'database_unavailable')
      ) {
        throw new ApiError({
          type: 'https://guc.cm/errors/service-unavailable',
          title: 'Service indisponible',
          status: 503,
          detail: 'La destination authentifiée ne peut pas être résolue pour le moment.',
          code: 'db.unavailable',
          correlationId:
            typeof errorPayload.correlationId === 'string' ? errorPayload.correlationId : undefined,
        });
      }
    }
    throw new Error('Unable to resolve the authenticated home route.');
  }

  if (payload.homePath === null) return null;

  const isSafeHomePath =
    payload.homePath.startsWith('/') &&
    !payload.homePath.startsWith('//') &&
    !payload.homePath.includes('\\');
  if (!isSafeHomePath) {
    throw new Error('Session home endpoint returned an invalid route.');
  }

  return payload.homePath;
}
