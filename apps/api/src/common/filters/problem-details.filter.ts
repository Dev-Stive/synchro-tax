/**
 * Rôle : Filtre global : convertit toute exception en problem+json RFC 9457
 * avec type/title/status/detail/instance/correlation_id. Ne JAMAIS exposer
 * le message PG brut, ni les stack traces en production.
 *
 * Dépend de :
 *   - apps/api/src/config/configuration.ts (namespace `observability`)
 *   - apps/api/src/common/i18n/i18n.service.ts (`errors.<slug>.title`
 *     et `errors.<slug>.detail` dans `messages/*.json`)
 *   - apps/api/src/common/decorators/current-context.decorator.ts
 *     (type `RequestContext` pour lire `user.locale`)
 *
 * À respecter :
 *   - Type URI : https://guc.cm/errors/<slug> (stable, non traduit).
 *   - `code` : identifiant stable, non traduit (le frontend peut mapper).
 *   - `title` : traduit via `errors.<slug>.title` (fallback hardcodé).
 *   - `detail` : traduit via `errors.<slug>.detail` UNIQUEMENT si le
 *     `detail` courant est un texte par défaut (pas un message métier
 *     spécifique remonté par l'exception).
 *   - Stack en dev uniquement (`observability.nodeEnv !== 'production'`).
 *   - Enregistré via `APP_FILTER` (voir `CommonModule`).
 */

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

import type { AppConfiguration } from '../../config/configuration';
import type { RequestContext } from '../decorators/current-context.decorator';
import { I18nService } from '../i18n/i18n.service';

/**
 * Structure d'une réponse d'erreur RFC 9457 (problem+json).
 *
 * @see https://www.rfc-editor.org/rfc/rfc9457
 */
export interface ProblemDetail {
  /** URI qui identifie le type d'erreur (stable, non traduit). */
  type: string;
  /** Résumé court, traduit via `errors.<slug>.title`. */
  title: string;
  /** Code HTTP de la réponse. */
  status: number;
  /** Description longue, traduite si le détail est générique. */
  detail?: string;
  /** Chemin de la requête qui a échoué. */
  instance?: string;
  /** Code applicatif stable (ex. auth.invalid_credentials). Non traduit. */
  code?: string;
  /** Identifiant de corrélation pour relier aux logs serveur. */
  correlationId?: string;
  /** Erreurs par champ (validation Zod). */
  errors?: Array<{ path: string; code: string; message: string }>;
  /** Stack trace — jamais exposée en production. */
  stack?: string;
  /** ⚠️ Signale que le 401 vient d'un MFA manquant — pas d'identifiants invalides. */
  requiresMfa?: boolean;
  /**
   * Challenge token HMAC signé — présent UNIQUEMENT quand
   * `code === 'auth.mfa_required'`. À transmettre tel quel à
   * `POST /v1/auth/mfa/challenge` avec `{ totpCode }` OU
   * `{ recoveryCode }`. TTL 5 min.
   *
   * ⚠️ **Ne PAS logger ni stocker ce token** — il vaut un mot de passe
   *    temporaire (permet de valider un TOTP sans re-fournir le mot de
   *    passe pendant 5 min).
   */
  challengeToken?: string;
}

/**
 * Table de correspondance SQLSTATE → { status HTTP, titre par défaut,
 * slug de type }. Exportée pour être réutilisée par `pg-errors.ts`.
 *
 * ⚠️ Le `title` ici est un **fallback** si `errors.<slug>.title` n'existe
 * pas dans les catalogues i18n. Il est en français car c'est la locale
 * par défaut ; les autres locales passent par `I18nService`.
 */
export const SQLSTATE_TO_HTTP: Record<
  string,
  { status: number; title: string; slug: string }
> = {
  '23502': {
    status: 422,
    title: 'Champ obligatoire manquant',
    slug: 'not-null-violation',
  },
  '23503': {
    status: 422,
    title: 'Clé étrangère invalide',
    slug: 'foreign-key-violation',
  },
  '23505': {
    status: 409,
    title: 'Violation de contrainte unique',
    slug: 'unique-violation',
  },
  '23514': {
    status: 422,
    title: 'Contrainte de validation violée',
    slug: 'check-violation',
  },
  '23P01': {
    status: 409,
    title: 'Exclusion violée',
    slug: 'exclusion-violation',
  },
  '42501': {
    status: 403,
    title: 'Permission refusée',
    slug: 'insufficient-privilege',
  },
  '55000': {
    status: 409,
    title: "État de l'objet incompatible",
    slug: 'object-not-in-prerequisite-state',
  },
  P0001: {
    status: 422,
    title: 'Règle métier violée',
    slug: 'business-rule-violation',
  },
  '40001': {
    status: 409,
    title: 'Conflit de sérialisation',
    slug: 'serialization-failure',
  },
  '40P01': {
    status: 409,
    title: 'Interblocage détecté',
    slug: 'deadlock-detected',
  },
  '57014': {
    status: 408,
    title: 'Requête annulée (timeout)',
    slug: 'statement-timeout',
  },
};

/**
 * Détails par défaut utilisés quand un `ProblemDetail` est construit
 * sans message spécifique. Ces textes sont **traduits** via
 * `errors.<slug>.detail`. On les identifie par leur valeur exacte pour
 * ne remplacer **que** les détails génériques — jamais un message
 * spécifique remonté par une exception métier.
 */
const DEFAULT_DETAILS: ReadonlySet<string> = new Set([
  'Voir les logs serveur pour le détail.',
  'Une erreur interne est survenue.',
  'Un ou plusieurs champs sont invalides.',
  'Veuillez patienter avant de réessayer.',
]);

/** Génère l'URL de type RFC 9457 pour un slug donné. */
export function problemType(slug: string): string {
  return `https://guc.cm/errors/${slug}`;
}

/** Construit un ProblemDetail minimal. */
export function createProblem(
  status: number,
  slug: string,
  title: string,
  detail?: string,
): ProblemDetail {
  const p: ProblemDetail = { type: problemType(slug), title, status };
  if (detail) p.detail = detail;
  return p;
}

/**
 * Filtre global d'exception — dernière ligne de défense.
 *
 * Ordre de traitement :
 *   1. HttpException → extrait status, message, extensions
 *   2. ZodError      → 400 avec erreurs par champ
 *   3. Error + code  → SQLSTATE mappé via SQLSTATE_TO_HTTP
 *   4. Autre Error   → 500 (message générique en production)
 *   5. Unknown       → 500
 *   6. Localisation  → `title` et `detail` traduits via `I18nService`
 *
 * ⚠️ Injecté via `APP_FILTER` dans `CommonModule` — jamais instancié
 * manuellement dans `main.ts`.
 */
@Injectable()
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  /** Environnement d'exécution (contrôle stack trace et detail 500). */
  private readonly nodeEnv: 'development' | 'test' | 'production';

  /** Locale de fallback si aucune information n'est disponible. */
  private readonly defaultLocale: string;

  constructor(
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly i18n: I18nService,
  ) {
    this.nodeEnv = this.config.get('observability.nodeEnv', { infer: true });
    this.defaultLocale = this.i18n.getDefaultLocale();
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const correlationId = this.resolveCorrelationId(req);
    const instance = req.originalUrl || req.url;

    // 1. Construire le ProblemDetail (textes par défaut en français)
    const problem = this.toProblem(exception, instance, correlationId);

    // 2. Localiser `title` et `detail` selon la locale de l'utilisateur
    const locale = this.resolveLocale(req);
    this.localizeProblem(problem, locale);

    // 3. Logger (5xx ERROR, 4xx WARN) — le message PG brut reste ici
    if (problem.status >= 500) {
      this.logger.error(
        `[${correlationId}] ${req.method} ${instance} → ${problem.status} (${problem.type}) [locale=${locale}]`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else if (problem.status >= 400) {
      this.logger.warn(
        `[${correlationId}] ${req.method} ${instance} → ${problem.status} (${problem.type}) [locale=${locale}]`,
      );
    }

    // 4. Stack en dev uniquement
    if (this.nodeEnv !== 'production' && exception instanceof Error) {
      problem.stack = exception.stack;
    }

    res.status(problem.status).type('application/problem+json').json(problem);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LOCALISATION
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Résout la locale de l'utilisateur pour cette requête.
   *
   * Ordre de priorité :
   *   1. `request.context.user.locale` — si `SessionGuard` a chargé
   *      l'utilisateur (cas nominal pour les erreurs métier).
   *   2. Premier code de `Accept-Language` — si pas de session
   *      (erreur 401, 400 sur /login, etc.).
   *   3. `DEFAULT_LOCALE` (`fr`) — fallback final.
   *
   * ⚠️ Ne fait AUCUN appel DB : `user.locale` est déjà dans le contexte
   * posé par `SessionGuard`. Un filtre ne doit jamais déclencher de I/O.
   */
  private resolveLocale(req: Request): string {
    const context = (req as Request & { context?: RequestContext }).context;
    const userLocale = context?.user?.locale;
    if (typeof userLocale === 'string' && userLocale.length > 0) {
      return userLocale;
    }

    const accept = req.headers['accept-language'];
    if (typeof accept === 'string' && accept.length > 0) {
      // "fr-CM,fr;q=0.9,en;q=0.8" → "fr"
      const first = accept.split(',')[0]?.split(';')[0]?.trim();
      const base = first?.split('-')[0]?.toLowerCase();
      if (base && /^[a-z]{2,3}$/.test(base)) {
        return base;
      }
    }

    return this.defaultLocale;
  }

  /**
   * Remplace `title` et, si le `detail` est un texte par défaut,
   * remplace aussi `detail`, par leurs traductions dans `locale`.
   *
   * Clés i18n attendues (à ajouter dans `messages/*.json`) :
   *   - `errors.<slug>.title`  (string)
   *   - `errors.<slug>.detail` (string)
   *
   * Si la clé n'existe pas :
   *   - `title` : le fallback hardcodé est conservé (FR).
   *   - `detail` : le `detail` courant est conservé.
   *
   * ⚠️ On ne remplace `detail` QUE si sa valeur actuelle est un texte
   * par défaut (voir `DEFAULT_DETAILS`). Un message spécifique remonté
   * par une exception métier ("Email déjà utilisé") doit être préservé —
   * c'est le use-case qui est responsable de le traduire avant de lever
   * l'exception (via `I18nService.translate('errors.auth.email_taken', locale)`).
   */
  private localizeProblem(problem: ProblemDetail, locale: string): void {
    const slug = this.slugFromType(problem.type);
    if (!slug) return;

    // Title — toujours tenté
    const localizedTitle = this.i18n.translateOrNull(
      `errors.${slug}.title`,
      locale,
    );
    if (localizedTitle !== null) {
      problem.title = localizedTitle;
    }

    // Detail — détecte les textes génériques OU les Nest defaults anglais
    const isGenericDetail =
      problem.detail === undefined ||
      DEFAULT_DETAILS.has(problem.detail) ||
      // Nest defaults : "Bad Request", "Not Found", "Forbidden"…
      problem.detail === HttpStatus[problem.status];

    if (isGenericDetail) {
      const localizedDetail = this.i18n.translateOrNull(
        `errors.${slug}.detail`,
        locale,
      );
      if (localizedDetail !== null) {
        problem.detail = localizedDetail;
      }
    }
    // Sinon : message métier custom ("Email déjà utilisé") → préservé
  }

  /**
   * Extrait le slug depuis l'URI de type RFC 9457.
   *
   * @example
   * slugFromType('https://guc.cm/errors/unique-violation') // => 'unique-violation'
   * slugFromType('about:blank')                             // => null
   */
  private slugFromType(type: string): string | null {
    const prefix = 'https://guc.cm/errors/';
    if (!type.startsWith(prefix)) return null;
    const slug = type.slice(prefix.length);
    return slug.length > 0 ? slug : null;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CONSTRUCTION DU PROBLEMDETAIL (inchangé sauf indent)
  // ══════════════════════════════════════════════════════════════════════════

  /** Extrait un identifiant de corrélation stable (header ou généré). */
  private resolveCorrelationId(req: Request): string {
    const fromHeader = (
      req.headers['x-correlation-id'] as string | undefined
    )?.trim();
    if (fromHeader) return fromHeader;
    const fromReq = (req as { correlationId?: string }).correlationId;
    if (fromReq) return fromReq;
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /** Convertit une exception inconnue en ProblemDetail (textes FR par défaut). */
  private toProblem(
    exception: unknown,
    instance: string,
    correlationId: string,
  ): ProblemDetail {
    // 1. HttpException Nest
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const problem =
        typeof response === 'object' && response !== null && 'type' in response
          ? (response as ProblemDetail)
          : this.fromHttpResponse(status, response);
      problem.status = status;
      problem.instance = instance;
      problem.correlationId = correlationId;
      return problem;
    }

    // 2. ZodError (validation)
    if (this.isZodError(exception)) {
      const errors = exception.issues.map((i) => ({
        path: i.path.join('.'),
        code: i.code,
        message: i.message,
      }));
      const problem = createProblem(
        HttpStatus.BAD_REQUEST,
        'validation-failed',
        'Requête invalide',
        'Un ou plusieurs champs sont invalides.',
      );
      problem.errors = errors;
      problem.instance = instance;
      problem.correlationId = correlationId;
      return problem;
    }

    // 3. Erreur PostgreSQL (SQLSTATE)
    if (this.isPgError(exception)) {
      const mapping = SQLSTATE_TO_HTTP[exception.code];
      const problem = mapping
        ? createProblem(
            mapping.status,
            mapping.slug,
            mapping.title,
            'Voir les logs serveur pour le détail.',
          )
        : createProblem(
            HttpStatus.INTERNAL_SERVER_ERROR,
            'database-error',
            'Erreur base de données',
            'Une erreur interne est survenue.',
          );
      problem.code = exception.code;
      problem.instance = instance;
      problem.correlationId = correlationId;
      return problem;
    }

    // 4. Error générique
    if (exception instanceof Error) {
      const problem = createProblem(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'internal-error',
        'Erreur interne',
        this.nodeEnv === 'production'
          ? 'Une erreur interne est survenue.'
          : exception.message,
      );
      problem.instance = instance;
      problem.correlationId = correlationId;
      return problem;
    }

    // 5. Inconnu
    const problem = createProblem(
      HttpStatus.INTERNAL_SERVER_ERROR,
      'unknown-error',
      'Erreur inconnue',
      'Une erreur interne est survenue.',
    );
    problem.instance = instance;
    problem.correlationId = correlationId;
    return problem;
  }

  /** Convertit une réponse HttpException (string ou objet) en ProblemDetail. */
  private fromHttpResponse(
    status: number,
    response: string | object,
  ): ProblemDetail {
    const slugByStatus: Record<number, string> = {
      400: 'bad-request',
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not-found',
      405: 'method-not-allowed',
      408: 'request-timeout',
      409: 'conflict',
      413: 'payload-too-large',
      415: 'unsupported-media-type',
      422: 'unprocessable-entity',
      429: 'too-many-requests',
      500: 'internal-error',
      503: 'service-unavailable',
    };
    const slug = slugByStatus[status] ?? 'error';
    const title = HttpStatus[status] ?? 'Error';

    let detail: string | undefined;
    if (typeof response === 'string') {
      detail = response;
    } else if (
      response &&
      typeof response === 'object' &&
      'message' in response
    ) {
      const msg = (response as { message: unknown }).message;
      detail = Array.isArray(msg) ? msg.join(', ') : String(msg);
    }

    return createProblem(status, slug, title, detail);
  }

  /** Guard : détecte une ZodError sans importer Zod (découplage). */
  private isZodError(e: unknown): e is {
    name: 'ZodError';
    issues: Array<{ path: (string | number)[]; code: string; message: string }>;
  } {
    return (
      typeof e === 'object' &&
      e !== null &&
      (e as { name?: string }).name === 'ZodError' &&
      Array.isArray((e as { issues?: unknown[] }).issues)
    );
  }

  /** Guard : détecte une DatabaseError pg. */
  private isPgError(e: unknown): e is { code: string; message: string } {
    return (
      typeof e === 'object' &&
      e !== null &&
      typeof (e as { code?: unknown }).code === 'string' &&
      /^[0-9A-Z]{5}$/.test((e as { code: string }).code)
    );
  }
}
