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

/** Projection typée des colonnes SQL exposées pour un fournisseur. */
export interface ProviderRow {
  /** UUID primaire du fournisseur. */
  id: string;
  /** Code stable référencé par les intégrations métier. */
  code: string;
  /** Nom lisible du fournisseur. */
  name: string;
  /** Famille fonctionnelle du fournisseur. */
  kind: IntegrationKind;
  /** Codes ISO alpha-2 des pays couverts. */
  countryCodes: string[];
  /** Niveau de disponibilité API établi à partir de preuves. */
  apiAvailability: ApiAvailability;
  /** URL de documentation technique, ou null. */
  docsUrl: string | null;
  /** URL du portail fournisseur, ou null. */
  portalUrl: string | null;
  /** Justification de l’évaluation de disponibilité API. */
  evidenceNote: string;
  /** URLs qui étayent l’évaluation courante. */
  evidenceUrls: string[];
  /** Date de la dernière vérification des preuves. */
  verifiedOn: string;
  /** Résumé court du catalogue, ou null. */
  shortSummary: string | null;
  /** Description longue du fournisseur, ou null. */
  description: string | null;
  /** URL du logo, ou null. */
  logoUrl: string | null;
  /** URL de couverture, ou null. */
  coverUrl: string | null;
  /** Adresse de contact, ou null. */
  contactEmail: string | null;
  /** Page de contact, ou null. */
  contactUrl: string | null;
  /** Visibilité dans le catalogue public. */
  isPublic: boolean;
  /** État de mise en avant dans le catalogue. */
  isFeatured: boolean;
  /** Priorité de tri dans le catalogue. */
  sortOrder: number;
  /** Horodatage UTC de création, utilisé par la pagination keyset. */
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
 * Projection commune aux clauses `SELECT` et `RETURNING`.
 *
 * L’énumération locale protège la réponse publique des nouvelles colonnes
 * ajoutées au schéma et normalise les noms SQL vers le contrat camelCase.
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

/** Associe chaque propriété modifiable à un identifiant SQL constant. */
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
 * Adaptateur de persistance des fournisseurs de portée plateforme.
 *
 * Même si les lignes ne sont pas organisationnelles, chaque opération
 * conserve le contexte authentifié et passe par le runner RLS normal : cela
 * respecte la frontière d’accès SQL, les journaux globaux et les conventions
 * transactionnelles de l’API.
 */
@Injectable()
export class ProvidersRepository extends SqlRepository {
  /**
   * Injecte le runner PostgreSQL transactionnel partagé par l’API.
   *
   * @param runner Runner RLS fourni par `DatabaseModule`.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Recherche un fournisseur à partir de sa clé primaire.
   *
   * @param ctx Contexte utilisateur utilisé par la transaction RLS.
   * @param id UUID du fournisseur.
   * @returns Ligne projetée ou null si l’identifiant n’existe pas.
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
   * Recherche une page de fournisseurs avec filtres et pagination keyset.
   *
   * L’ordre `(created_at DESC, id DESC)` est total et stable. Une ligne
   * supplémentaire est lue uniquement pour déterminer si un curseur de
   * continuation doit être renvoyé. Toutes les valeurs provenant des filtres
   * et du curseur restent des paramètres SQL; seuls les noms de colonnes
   * issus de constantes sont intégrés à l’instruction.
   *
   * @param ctx Contexte utilisateur utilisé par la transaction RLS.
   * @param query Paramètres de liste validés par `ListProvidersQuerySchema`.
   * @returns Page de lignes et curseur opaque de la page suivante.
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
   * Insère un fournisseur et retourne les valeurs réellement persistées.
   *
   * Les identifiants et horodatages générés restent gérés par PostgreSQL;
   * aucune colonne interne ou calculée n’est acceptée depuis le DTO.
   *
   * @param ctx Contexte utilisateur utilisé par la transaction RLS.
   * @param dto Charge utile de création validée et normalisée par Zod.
   * @returns Projection explicite du fournisseur inséré.
   * @throws Error si l’insertion ne retourne pas la ligne attendue.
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
   * Met à jour uniquement les propriétés mutables présentes dans le patch.
   *
   * La correspondance clé DTO/colonne SQL provient de `UPDATE_COLUMNS`;
   * aucun identifiant de colonne n’est construit depuis une valeur client.
   * Les valeurs nulles explicites sont conservées pour effacer une métadonnée
   * nullable. Un DTO vide est refusé avant la génération du SQL.
   *
   * @param ctx Contexte utilisateur utilisé par la transaction RLS.
   * @param id UUID du fournisseur à modifier.
   * @param dto Patch partiel validé par le schéma runtime.
   * @returns Projection mise à jour ou null si la ligne a disparu.
   * @throws BadRequestException si aucun champ modifiable n’est présent.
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
   * Supprime un fournisseur sans contourner ses clés étrangères.
   *
   * Seule une violation `23503` est traduite ici en conflit métier explicite.
   * Les autres erreurs poursuivent le chemin central de traitement SQLSTATE.
   * Aucun message de pilote ni nom de contrainte n’est renvoyé au client.
   *
   * @param ctx Contexte utilisateur utilisé par la transaction RLS.
   * @param id UUID du fournisseur à supprimer.
   * @returns true si une ligne a été supprimée, false si elle était absente.
   * @throws ConflictException si une ressource dépendante référence encore
   *         le fournisseur.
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
 * Vérifie qu’une propriété du DTO peut être utilisée dans une mise à jour.
 *
 * La liste de vérité est `UPDATE_COLUMNS`, définie dans le code. Cette garde
 * empêche toute injection d’identifiant SQL et permet au dépôt de rester sûr
 * même lorsqu’il est appelé sans traverser le schéma Zod du contrôleur.
 *
 * @param key Nom de propriété obtenu lors de l’énumération du patch.
 * @returns true si cette propriété possède une colonne SQL déclarée.
 */
function isUpdateProviderField(key: string): key is keyof UpdateProviderDto {
  return Object.hasOwn(UPDATE_COLUMNS, key);
}
