/**
 * Rôle : Mapping SQLSTATE → ProblemDetail RFC 9457.
 *
 * Dépend de : apps/api/src/common/filters/problem-details.filter.ts
 *
 * À respecter :
 *   - Ne jamais exposer le message PostgreSQL brut au client.
 *   - Logger le détail côté serveur avec correlation_id (fait par le filtre).
 */

import { HttpException } from '@nestjs/common';
import type { DatabaseError } from 'pg';
import {
  ProblemDetail,
  SQLSTATE_TO_HTTP,
  createProblem,
} from '../common/filters/problem-details.filter';

/**
 * Guard : détecte une erreur PostgreSQL (DatabaseError de pg).
 *
 * @param err Valeur inconnue
 * @returns true si `err` ressemble à une DatabaseError pg
 */
export function isPgError(err: unknown): err is DatabaseError {
  return (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { code?: unknown }).code === 'string' &&
    /^[0-9A-Z]{5}$/.test((err as { code: string }).code)
  );
}

/**
 * Convertit une erreur PostgreSQL en ProblemDetail RFC 9457.
 *
 * @param err Erreur inconnue (idéalement une DatabaseError)
 * @returns ProblemDetail — le message PG brut n'est jamais exposé
 */
export function pgErrorToHttp(err: unknown): ProblemDetail {
  const code = isPgError(err) ? err.code : undefined;
  const mapping = code ? SQLSTATE_TO_HTTP[code] : undefined;

  if (mapping) {
    const problem = createProblem(
      mapping.status,
      mapping.slug,
      mapping.title,
      'Voir les logs serveur pour le détail.',
    );
    problem.code = code;
    return problem;
  }

  // SQLSTATE inconnu ou erreur non-pg
  const problem = createProblem(
    500,
    'database-error',
    'Erreur base de données',
    'Une erreur interne est survenue.',
  );
  if (code) problem.code = code;
  return problem;
}

/**
 * Lève une HttpException Nest à partir d'une erreur PostgreSQL.
 * Utile pour les services qui veulent `throwPgError(err)` directement.
 *
 * @param err Erreur inconnue
 * @throws HttpException avec le ProblemDetail mappé
 */
export function throwPgError(err: unknown): never {
  const problem = pgErrorToHttp(err);
  throw new HttpException(problem, problem.status);
}
