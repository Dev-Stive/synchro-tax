/**
 * Rôle : Types ProblemDetail RFC 9457 + classe ApiError. Helpers : isApiError, getFieldErrors, isUnauthorized, isForbidden, isNotFound.
 *
 * Dépend de :
 *   - apps/web/lib/api/client.ts
 *
 * À implémenter :
 *   - export class ApiError extends Error
 *   - export interface ProblemDetail
 *   - export function isApiError(e): e is ApiError
 */
/**
 * Types d'erreur RFC 9457 (problem+json).
 *
 * Le serveur renvoie toujours un Content-Type application/problem+json avec
 * la forme { type, title, status, detail?, instance?, code?, errors? }.
 */

export interface ProblemDetail {
  /** URI identifiant le type d'erreur (ex: https://guc.cm/errors/validation). */
  type: string;
  /** Résumé court lisible. */
  title: string;
  /** Code HTTP (400, 403, 404, 409…). */
  status: number;
  /** Description longue optionnelle. */
  detail?: string;
  /** Chemin de la requête. */
  instance?: string;
  /** Code applicatif stable (ex: 'auth.invalid_credentials'). */
  code?: string;
  /** Erreurs par champ (validation). */
  errors?: Array<{
    path: string;
    code: string;
    message: string;
  }>;
}

/** Returns the user-facing text from an RFC 9457 error response. */
export function getProblemMessage(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null;

  if ('detail' in value && typeof value.detail === 'string' && value.detail.trim()) {
    return value.detail;
  }
  if ('title' in value && typeof value.title === 'string' && value.title.trim()) {
    return value.title;
  }
  return null;
}

/**
 * Erreur typée pour les réponses HTTP non-2xx.
 */
export class ApiError extends Error {
  readonly problem: ProblemDetail;

  constructor(problem: ProblemDetail) {
    super(problem.title || `HTTP ${problem.status}`);
    this.name = 'ApiError';
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }
  get code(): string | undefined {
    return this.problem.code;
  }
  get detail(): string | undefined {
    return this.problem.detail;
  }
}

/** Vérifie si une valeur est une ApiError. */
export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

/** Vérifie si l'erreur est un 401. */
export function isUnauthorized(e: unknown): boolean {
  return isApiError(e) && e.status === 401;
}

/** Vérifie si l'erreur est un 403. */
export function isForbidden(e: unknown): boolean {
  return isApiError(e) && e.status === 403;
}

/** Vérifie si l'erreur est un 404. */
export function isNotFound(e: unknown): boolean {
  return isApiError(e) && e.status === 404;
}

/**
 * Extrait les erreurs par champ d'une ApiError.
 *
 * @returns Dictionnaire { path: message }
 */
export function getFieldErrors(e: unknown): Record<string, string> {
  if (!isApiError(e) || !e.problem.errors) return {};
  const out: Record<string, string> = {};
  for (const fe of e.problem.errors) {
    if (!out[fe.path]) out[fe.path] = fe.message;
  }
  return out;
}
