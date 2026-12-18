/**
 * Dépôt SQL du catalogue global `integration_providers`.
 *
 * Toutes les instructions passent par le runner RLS-aware de
 * `SqlRepository`, utilisent des paramètres positionnels et sélectionnent
 * uniquement les colonnes déclarées dans la projection publique. La
 * suppression s’appuie sur les clés étrangères réelles : aucune ressource
 * dépendante n’est supprimée en cascade par l’API.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import { isPgError } from '../../../database/pg-errors';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ApiAvailability,
  CreateProviderDto,
  IntegrationKind,
  ListProvidersQuery,
  UpdateProviderDto,
} from './providers.dto';

/** Fully mapped SQL projection of one integration-provider record. */
export interface ProviderRow {
  /** Primary provider UUID. */
  id: string;
  /** Stable provider code. */
  code: string;
  /** Human-readable provider name. */
  name: string;
  /** Provider integration category. */
  kind: IntegrationKind;
  /** Supported ISO country codes. */
  countryCodes: string[];
  /** Evidence-based API availability category. */
  apiAvailability: ApiAvailability;
  /** Documentation URL. */
  docsUrl: string | null;
  /** Provider portal URL. */
  portalUrl: string | null;
  /** Rationale for the current API-availability assessment. */
  evidenceNote: string;
  /** URLs supporting the current assessment. */
  evidenceUrls: string[];
  /** Date on which the evidence was last checked. */
  verifiedOn: string;
  /** Short catalogue description. */
  shortSummary: string | null;
  /** Long-form catalogue description. */
  description: string | null;
  /** Provider logo URL. */
  logoUrl: string | null;
  /** Provider cover URL. */
  coverUrl: string | null;
  /** Contact email. */
  contactEmail: string | null;
  /** Contact page URL. */
  contactUrl: string | null;
  /** Public catalogue visibility. */
  isPublic: boolean;
  /** Featured catalogue status. */
  isFeatured: boolean;
  /** Catalogue sort weight. */
  sortOrder: number;
  /** Creation timestamp used for display and cursor pagination. */
  createdAt: string;
}

/**
 * Résultat interne du dépôt pour une liste paginée. Le service le convertit
 * en enveloppe HTTP `{ items, nextCursor }`.
 */
export interface ProviderPage {
  /** Lignes correspondant aux filtres de la requête. */
  rows: ProviderRow[];
  /** Curseur de reprise après la dernière ligne, ou null en fin de liste. */
  nextCursor: string | null;
}

/**
 * Explicit projection shared by SELECT and RETURNING statements. Keeping
 * this list local prevents schema growth from leaking into public responses.
 */
const PROVIDER_COLUMNS = `
  id,
  code,
  name,
  kind::text AS kind,
  country_codes AS "countryCodes",
  api_availability::text AS "apiAvailability",
  docs_url AS "docsUrl",
  portal_url AS "portalUrl",
  evidence_note AS "evidenceNote",
  evidence_urls AS "evidenceUrls",
  verified_on::text AS "verifiedOn",
  short_summary AS "shortSummary",
  description,
  logo_url AS "logoUrl",
  cover_url AS "coverUrl",
  contact_email AS "contactEmail",
  contact_url AS "contactUrl",
  is_public AS "isPublic",
  is_featured AS "isFeatured",
  sort_order AS "sortOrder",
  to_char(
    created_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "createdAt"
`;

/** Maps public DTO property names to fixed, trusted database columns. */
const UPDATE_COLUMNS: Record<keyof UpdateProviderDto, string> = {
  code: 'code',
  name: 'name',
  kind: 'kind',
  countryCodes: 'country_codes',
  apiAvailability: 'api_availability',
  docsUrl: 'docs_url',
  portalUrl: 'portal_url',
  evidenceNote: 'evidence_note',
  evidenceUrls: 'evidence_urls',
  verifiedOn: 'verified_on',
  shortSummary: 'short_summary',
  description: 'description',
  logoUrl: 'logo_url',
  coverUrl: 'cover_url',
  contactEmail: 'contact_email',
  contactUrl: 'contact_url',
  isPublic: 'is_public',
  isFeatured: 'is_featured',
  sortOrder: 'sort_order',
};

/**
 * Repository for provider reads and writes.
 *
 * Providers are platform-scoped, but the normal transaction runner still
 * receives the authenticated request context to preserve audit/session
 * identity and the API's RLS-aware query conventions.
 */
@Injectable()
export class ProvidersRepository extends SqlRepository {
  /**
   * Constructs the repository with the API's shared transaction runner.
   *
   * @param runner PostgreSQL transaction runner shared by `DatabaseModule`.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Finds one provider by its UUID.
   *
   * @param ctx Authenticated platform request context.
   * @param id Provider UUID.
   * @returns The provider or `null` when it does not exist.
   */
  async findById(ctx: TenantContext, id: string): Promise<ProviderRow | null> {
    return this.queryOne<ProviderRow>(
      ctx,
      `SELECT ${PROVIDER_COLUMNS}
         FROM integration_providers
        WHERE id = $1`,
      [id],
    );
  }

  /**
   * Returns a keyset-paginated provider list with optional searchable fields.
   *
   * Results are ordered by `(created_at DESC, id DESC)`. One extra row is
   * fetched to determine whether a continuation cursor should be returned.
   *
   * @param ctx Authenticated platform request context.
   * @param query Validated pagination and filter parameters.
   * @returns Page rows and an opaque cursor for the following page.
   */
  async list(
    ctx: TenantContext,
    query: ListProvidersQuery,
  ): Promise<ProviderPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.q) {
      const pattern = `%${query.q.replace(/[%_]/g, '\\$&')}%`;
      const search = addParam(pattern);
      filters.push(
        `(code ILIKE ${search} ESCAPE '\\' OR name ILIKE ${search} ESCAPE '\\')`,
      );
    }
    if (query.kind)
      filters.push(`kind = ${addParam(query.kind)}::integration_kind`);
    if (query.apiAvailability) {
      filters.push(
        `api_availability = ${addParam(query.apiAvailability)}::api_availability`,
      );
    }
    if (query.isPublic !== undefined) {
      filters.push(`is_public = ${addParam(query.isPublic === 'true')}`);
    }
    if (query.isFeatured !== undefined) {
      filters.push(`is_featured = ${addParam(query.isFeatured === 'true')}`);
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      filters.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    params.push(query.limit + 1);
    const rows = await this.query<ProviderRow>(
      ctx,
      `SELECT ${PROVIDER_COLUMNS}
         FROM integration_providers
         ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT $${params.length}`,
      params,
    );
    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.id })
          : null,
    };
  }

  /**
   * Inserts a validated provider and returns its explicit public projection.
   *
   * @param ctx Authenticated platform request context.
   * @param dto Fully validated provider creation payload.
   * @returns The provider row as stored by PostgreSQL.
   */
  async create(
    ctx: TenantContext,
    dto: CreateProviderDto,
  ): Promise<ProviderRow> {
    const row = await this.queryOne<ProviderRow>(
      ctx,
      `INSERT INTO integration_providers (
         code, name, kind, country_codes, api_availability, docs_url,
         portal_url, evidence_note, evidence_urls, verified_on,
         short_summary, description, logo_url, cover_url, contact_email,
         contact_url, is_public, is_featured, sort_order
       ) VALUES (
         $1, $2, $3::integration_kind, $4::char(2)[],
         $5::api_availability, $6, $7, $8, $9, $10,
         $11, $12, $13, $14, $15, $16, $17, $18, $19
       )
       RETURNING ${PROVIDER_COLUMNS}`,
      [
        dto.code,
        dto.name,
        dto.kind,
        dto.countryCodes,
        dto.apiAvailability,
        dto.docsUrl ?? null,
        dto.portalUrl ?? null,
        dto.evidenceNote,
        dto.evidenceUrls,
        dto.verifiedOn,
        dto.shortSummary ?? null,
        dto.description ?? null,
        dto.logoUrl ?? null,
        dto.coverUrl ?? null,
        dto.contactEmail ?? null,
        dto.contactUrl ?? null,
        dto.isPublic,
        dto.isFeatured,
        dto.sortOrder,
      ],
    );
    if (!row) throw new Error('Provider insert did not return a row');
    return row;
  }

  /**
   * Applies only the supplied, whitelisted mutable fields.
   *
   * @param ctx Authenticated platform request context.
   * @param id Provider UUID.
   * @param dto Validated partial update.
   * @returns Updated provider row, or `null` if it disappeared before update.
   */
  async update(
    ctx: TenantContext,
    id: string,
    dto: UpdateProviderDto,
  ): Promise<ProviderRow | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(dto)) {
      if (!isUpdateProviderField(key) || value === undefined) continue;

      const column = UPDATE_COLUMNS[key];
      const cast =
        key === 'kind'
          ? '::integration_kind'
          : key === 'apiAvailability'
            ? '::api_availability'
            : key === 'countryCodes'
              ? '::char(2)[]'
              : '';
      values.push(value);
      assignments.push(`${column} = $${values.length}${cast}`);
    }

    if (assignments.length === 0) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/empty-provider-update',
        title: 'Modification vide',
        status: 400,
        detail: 'Au moins un champ fournisseur doit être fourni.',
        code: 'integrations.provider_update_empty',
      });
    }

    values.push(id);
    return this.queryOne<ProviderRow>(
      ctx,
      `UPDATE integration_providers
          SET ${assignments.join(', ')}
        WHERE id = $${values.length}
        RETURNING ${PROVIDER_COLUMNS}`,
      values,
    );
  }

  /**
   * Attempts a hard delete while preserving all database foreign-key rules.
   *
   * The only translated SQL condition is a dependent-row FK violation;
   * every other database error continues through the standard API error
   * mapper. No PostgreSQL diagnostic or constraint name reaches the client.
   *
   * @param ctx Authenticated platform request context.
   * @param id Provider UUID.
   * @returns `true` when the provider was removed; otherwise `false`.
   * @throws ConflictException when plans, connections, or subscriptions
   *         still reference the provider.
   */
  async delete(ctx: TenantContext, id: string): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          'DELETE FROM integration_providers WHERE id = $1',
          [id],
        )) > 0
      );
    } catch (error) {
      if (isPgError(error) && error.code === '23503') {
        throw new ConflictException({
          type: 'https://guc.cm/errors/integration-provider-in-use',
          title: 'Fournisseur encore utilisé',
          status: 409,
          detail:
            'Ce fournisseur ne peut pas être supprimé tant que des ressources en dépendent.',
          code: 'integrations.provider_in_use',
        });
      }
      throw error;
    }
  }
}

/**
 * Vérifie qu’un nom de champ fourni correspond à une colonne SQL explicite.
 *
 * La liste est déterminée par `UPDATE_COLUMNS`, jamais par une valeur
 * utilisateur. Cette garde évite aussi de construire une instruction `SET`
 * vide si le dépôt est appelé sans passer par le schéma Zod.
 *
 * @param key Clé de propriété issue du DTO de mise à jour.
 * @returns `true` uniquement pour une propriété persistable déclarée.
 */
function isUpdateProviderField(key: string): key is keyof UpdateProviderDto {
  return Object.hasOwn(UPDATE_COLUMNS, key);
}
