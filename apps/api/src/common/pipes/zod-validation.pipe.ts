/**
 * Rôle : Validation Zod de body/params/query. En cas d'échec, lance
 * BadRequestException avec un problem+json qui liste les erreurs
 * champ par champ (parsing safe).
 *
 * Dépend de :
 *   - apps/api/src/common/filters/problem-details.filter.ts (ProblemDetail)
 *
 * À respecter :
 *   - Erreurs formatées : { path: string, code: string, message: string }.
 *   - Jamais de valeur sensible dans le message d'erreur.
 *   - Ne valide que le type d'argument attendu (body, query, param).
 */

import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { ZodError, z } from 'zod';

import type { ProblemDetail } from '../filters/problem-details.filter';

/**
 * Erreur de validation au format RFC 9457, compatible avec
 * `ProblemDetailsFilter`.
 *
 * Chaque entrée décrit un champ invalide :
 *   - `path`    : chemin du champ (ex. `email`, `address.city`, `items[0].price`)
 *   - `code`    : code Zod stable (ex. `invalid_type`, `too_small`)
 *   - `message` : message lisible, sans valeur sensible
 */
export interface ValidationFieldError {
  /** Chemin du champ invalide (notation pointée, ex. `address.city`). */
  path: string;
  /** Code d'erreur Zod (ex. `invalid_type`, `too_small`, `custom`). */
  code: string;
  /** Message d'erreur lisible, sans valeur sensible. */
  message: string;
}

/**
 * Détail d'erreur de validation conforme à RFC 9457.
 *
 * Étend `ProblemDetail` en ajoutant le tableau `errors` qui liste
 * chaque champ invalide séparément.
 */
export interface ValidationProblemDetail extends ProblemDetail {
  /** Liste des champs invalides (vide si l'erreur est globale). */
  errors: ValidationFieldError[];
}

/**
 * Convertit une `ZodError` en tableau de `ValidationFieldError`.
 *
 * Utilise `error.issues` (et non `flatten()`) pour conserver le chemin
 * complet des champs imbriqués et les codes d'erreur Zod stables.
 *
 * @param error `ZodError` levée par `safeParse`
 * @returns Tableau d'erreurs par champ, sans valeur sensible
 *
 * @example
 * ```ts
 * const result = schema.safeParse({ email: 'invalid' });
 * if (!result.success) {
 *   const errors = toFieldErrors(result.error);
 *   // [{ path: 'email', code: 'invalid_format', message: 'Invalid email' }]
 * }
 * ```
 */
function toFieldErrors(error: ZodError): ValidationFieldError[] {
  return error.issues.map((issue: z.core.$ZodIssue) => ({
    // `path` est un tableau de clés (string | number). On le joint en
    // notation pointée pour un affichage stable côté client.
    path: issue.path.length > 0 ? issue.path.join('.') : '(root)',
    code: issue.code,
    message: issue.message,
  }));
}

/**
 * Construit l'objet `ProblemDetail` à partir d'une `ZodError`.
 *
 * @param error `ZodError` issue de `safeParse`
 * @param metadata Métadonnées Nest de l'argument (body/query/param)
 * @returns `ValidationProblemDetail` prêt à être lancé
 */
function buildValidationProblem(
  error: ZodError,
  metadata: ArgumentMetadata,
): ValidationProblemDetail {
  const target = metadata.type;
  const fields = toFieldErrors(error);

  return {
    // Type RFC 9457 — même slug que celui attendu par ProblemDetailsFilter
    // pour une ZodError (voir la branche `isZodError` du filtre).
    type: 'https://guc.cm/errors/validation-failed',
    title: 'Requête invalide',
    status: 400,
    detail:
      target === 'body'
        ? 'Le corps de la requête contient des champs invalides.'
        : target === 'query'
          ? 'Les paramètres de requête contiennent des champs invalides.'
          : target === 'param'
            ? 'Les paramètres de route contiennent des champs invalides.'
            : 'Un ou plusieurs champs sont invalides.',
    errors: fields,
  };
}

/**
 * Pipe de validation générique basé sur un schéma Zod.
 *
 * Le pipe reçoit un `z.ZodType` en paramètre de constructeur et l'applique
 * via `safeParse` (jamais `parse`, pour éviter une exception Zod brute).
 *
 * ⚠️ Ce pipe valide **tous** les types d'arguments (body, query, param)
 * sauf si une sous-classe restreint le type via `expectedType`.
 *
 * @example
 * ```ts
 * @Post()
 * create(@Body(new ZodValidationPipe(CreateInvoiceSchema)) dto: CreateInvoiceDto) {}
 * ```
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  /**
   * Type d'argument attendu (`body`, `query`, `param`).
   * `null` signifie : valider quel que soit le type d'argument.
   */
  protected readonly expectedType: ArgumentMetadata['type'] | null = null;

  constructor(protected readonly schema: z.ZodType<T>) {}

  /**
   * Valide la valeur entrante contre le schéma Zod.
   *
   * - Si le type d'argument ne correspond pas à `expectedType` (quand défini),
   *   la valeur est retournée sans validation.
   * - En cas d'échec, lance `BadRequestException` avec un `ProblemDetail`
   *   contenant `errors: ValidationFieldError[]`.
   * - En cas de succès, retourne les données **parsées** (avec coercition
   *   et transformations Zod appliquées).
   *
   * @param value Valeur brute fournie par Nest (body, query ou param)
   * @param metadata Métadonnées Nest (`type`, `metatype`, `data`)
   * @returns Données validées et transformées par Zod
   * @throws BadRequestException si la validation échoue
   */
  transform(value: unknown, metadata: ArgumentMetadata): T {
    // Restriction de type : ne valider que le type attendu si défini.
    if (this.expectedType !== null && metadata.type !== this.expectedType) {
      return value as T;
    }

    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException(
        buildValidationProblem(result.error, metadata),
      );
    }

    return result.data;
  }
}

/**
 * Pipe de validation dédié au corps de requête (`@Body()`).
 *
 * Ne valide que si `metadata.type === 'body'`. Pour les autres types
 * (query, param), la valeur est retournée sans validation.
 *
 * @example
 * ```ts
 * @Post()
 * create(@Body(new ZodBodyPipe(CreateInvoiceSchema)) dto: CreateInvoiceDto) {}
 * ```
 */
@Injectable()
export class ZodBodyPipe<T> extends ZodValidationPipe<T> {
  protected override readonly expectedType: ArgumentMetadata['type'] = 'body';
}

/**
 * Pipe de validation dédié aux paramètres de requête (`@Query()`).
 *
 * Ne valide que si `metadata.type === 'query'`. Pour les autres types
 * (body, param), la valeur est retournée sans validation.
 *
 * ⚠️ Les query params sont toujours des chaînes. Utiliser `z.coerce` dans
 * le schéma pour convertir les nombres et les booléens.
 *
 * @example
 * ```ts
 * @Get()
 * list(@Query(new ZodQueryPipe(ListInvoicesQuerySchema)) query: ListInvoicesQuery) {}
 * ```
 */
@Injectable()
export class ZodQueryPipe<T> extends ZodValidationPipe<T> {
  protected override readonly expectedType: ArgumentMetadata['type'] = 'query';
}

/**
 * Pipe de validation dédié aux paramètres de route (`@Param()`).
 *
 * Ne valide que si `metadata.type === 'param'`. Pour les autres types
 * (body, query), la valeur est retournée sans validation.
 *
 * @example
 * ```ts
 * @Get(':id')
 * get(@Param(new ZodParamPipe(IdParamSchema)) params: { id: string }) {}
 * ```
 */
@Injectable()
export class ZodParamPipe<T> extends ZodValidationPipe<T> {
  protected override readonly expectedType: ArgumentMetadata['type'] = 'param';
}
