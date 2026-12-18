/**
 * Dépôt SQL de `integration_routes`, exécuté dans le contexte RLS.
 *
 * Chaque requête sélectionne une projection publique explicite et passe par
 * le contexte tenant habituel. Les méthodes plateforme sont limitées en SQL
 * aux portées plateforme/pays; les méthodes organisationnelles lient la
 * propriété depuis le service et jamais depuis un DTO client.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { z } from 'zod';

import { SqlRepository } from '../../../database/sql-repository';
import { isPgError } from '../../../database/pg-errors';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  CreateOrganizationIntegrationRouteDto,
  CreatePlatformIntegrationRouteDto,
  ListOrganizationIntegrationRoutesQuery,
  ListPlatformIntegrationRoutesQuery,
  UpdateOrganizationIntegrationRouteDto,
  UpdatePlatformIntegrationRouteDto,
} from './routes.dto';

/** Projection camelCase explicite partagée par les requêtes de lecture/écriture. */
export interface IntegrationRouteRow {
  /** UUID primaire de la route. */
  id: string;
  /** Code catalogue de capacité acheminé par la route. */
  capabilityCode: string;
  /** Portée persistée, y compris la portée propre à une organisation. */
  routeScope: 'platform' | 'organization' | 'country';
  /** Code pays d’une route pays, sinon null. */
  countryCode: string | null;
  /** Priorité d’exécution de la route. */
  priority: number;
  /** UUID de la capacité sélectionnée, ou null en cas de repli. */
  capabilityId: string | null;
  /** Type de repli, ou null lorsqu’une capacité concrète est choisie. */
  fallbackKind: 'manual' | 'queue' | null;
  /** Indique si la route est activée. */
  isEnabled: boolean;
}

/** Page du dépôt avant conversion en enveloppe HTTP par le service. */
export interface IntegrationRoutePage {
  /** Projections de la page, hors ligne de prélecture éventuelle. */
  rows: IntegrationRouteRow[];
  /** Curseur de continuation opaque, ou null si la liste est terminée. */
  nextCursor: string | null;
}

/** Colonnes exposées; les colonnes internes de propriété ne sont pas retournées. */
const ROUTE_COLUMNS = `
  id,
  capability_code AS "capabilityCode",
  route_scope AS "routeScope",
  country_code AS "countryCode",
  priority,
  capability_id AS "capabilityId",
  fallback_kind AS "fallbackKind",
  is_enabled AS "isEnabled"
`;

/** Correspondance statique des champs modifiables plateforme vers SQL. */
const PLATFORM_UPDATE_COLUMNS: Record<
  keyof UpdatePlatformIntegrationRouteDto,
  string
> = {
  capabilityCode: 'capability_code',
  priority: 'priority',
  capabilityId: 'capability_id',
  fallbackKind: 'fallback_kind',
  countryCode: 'country_code',
  isEnabled: 'is_enabled',
};

/** Les mises à jour organisationnelles ne changent ni la propriété ni la portée. */
const ORGANIZATION_UPDATE_COLUMNS: Record<
  keyof UpdateOrganizationIntegrationRouteDto,
  string
> = {
  capabilityCode: 'capability_code',
  priority: 'priority',
  capabilityId: 'capability_id',
  fallbackKind: 'fallback_kind',
  isEnabled: 'is_enabled',
};

/** Schéma de validation de l’UUID contenu dans un curseur de route. */
const cursorIdSchema = z.uuid();

/** Opérations d’écriture pour lesquelles les contraintes sont traduites. */
type RouteWriteOperation = 'create' | 'update' | 'delete';

/**
 * Exécute les portées plateforme autorisées par la politique RLS et ne
 * consulte les routes organisationnelles qu’avec un UUID propriétaire lié.
 */
@Injectable()
export class IntegrationRoutesRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel partagé appliquant la RLS.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Charge une route plateforme/pays en excluant les lignes tenant.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Projection trouvée, ou null si absente/hors portée plateforme.
   */
  findPlatformById(
    ctx: TenantContext,
    id: string,
  ): Promise<IntegrationRouteRow | null> {
    return this.queryOne<IntegrationRouteRow>(
      ctx,
      `SELECT ${ROUTE_COLUMNS}
         FROM integration_routes
        WHERE id = $1
          AND route_scope IN ('platform', 'country')`,
      [id],
    );
  }

  /**
   * Charge une route uniquement si elle appartient à l’organisation active
   * et possède la portée organisationnelle; ce filtre complète la RLS.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID issu du contexte authentifié.
   * @param id UUID de route issu du chemin HTTP.
   * @returns Projection trouvée, ou null si absente ou étrangère au tenant.
   */
  findOrganizationById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<IntegrationRouteRow | null> {
    return this.queryOne<IntegrationRouteRow>(
      ctx,
      `SELECT ${ROUTE_COLUMNS}
         FROM integration_routes
        WHERE id = $1
          AND organization_id = $2
          AND route_scope = 'organization'`,
      [id, organizationId],
    );
  }

  /**
   * Retourne une page keyset de routes plateforme/pays. Le curseur UUID est
   * exclusif dans l’ordre décroissant; une ligne de prélecture détermine
   * l’existence d’une page suivante.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param query Filtres plateforme et pagination validés.
   * @returns Lignes de page et curseur UUID opaque éventuel.
   */
  async listPlatform(
    ctx: TenantContext,
    query: ListPlatformIntegrationRoutesQuery,
  ): Promise<IntegrationRoutePage> {
    const filters = [`route_scope IN ('platform', 'country')`];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.routeScope) {
      filters.push(`route_scope = ${addParam(query.routeScope)}`);
    }
    if (query.countryCode) {
      filters.push(`country_code = ${addParam(query.countryCode)}::char(2)`);
    }
    if (query.capabilityCode) {
      filters.push(`capability_code = ${addParam(query.capabilityCode)}`);
    }
    if (query.isEnabled !== undefined) {
      filters.push(`is_enabled = ${addParam(query.isEnabled === 'true')}`);
    }
    const cursorId = query.cursor ? decodeRouteCursor(query.cursor) : null;
    if (cursorId) filters.push(`id < ${addParam(cursorId)}::uuid`);

    params.push(query.limit + 1);
    const rows = await this.query<IntegrationRouteRow>(
      ctx,
      `SELECT ${ROUTE_COLUMNS}
         FROM integration_routes
        WHERE ${filters.join(' AND ')}
        ORDER BY id DESC
        LIMIT $${params.length}`,
      params,
    );
    return makePage(rows, query.limit);
  }

  /**
   * Retourne une page keyset limitée à l’UUID propriétaire choisi côté
   * serveur; aucun sélecteur d’organisation ne provient de la requête.
   *
   * @param ctx Contexte de base authentifié auquel la RLS s’applique.
   * @param organizationId UUID propriétaire issu de `RequestContext`.
   * @param query Filtres validés et paramètres de pagination.
   * @returns Lignes de la page et curseur UUID opaque éventuel.
   */
  async listOrganization(
    ctx: TenantContext,
    organizationId: string,
    query: ListOrganizationIntegrationRoutesQuery,
  ): Promise<IntegrationRoutePage> {
    const filters = [`organization_id = $1`, `route_scope = 'organization'`];
    const params: unknown[] = [organizationId];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.capabilityCode) {
      filters.push(`capability_code = ${addParam(query.capabilityCode)}`);
    }
    if (query.isEnabled !== undefined) {
      filters.push(`is_enabled = ${addParam(query.isEnabled === 'true')}`);
    }
    const cursorId = query.cursor ? decodeRouteCursor(query.cursor) : null;
    if (cursorId) filters.push(`id < ${addParam(cursorId)}::uuid`);

    params.push(query.limit + 1);
    const rows = await this.query<IntegrationRouteRow>(
      ctx,
      `SELECT ${ROUTE_COLUMNS}
         FROM integration_routes
        WHERE ${filters.join(' AND ')}
        ORDER BY id DESC
        LIMIT $${params.length}`,
      params,
    );
    return makePage(rows, query.limit);
  }

  /**
   * Insère une route plateforme ou pays sans colonne de propriété tenant.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param dto Portée et champs de route validés.
   * @returns Projection de la route persistée.
   * @throws ConflictException si la priorité existe déjà dans cette portée.
   * @throws UnprocessableEntityException si une référence est invalide.
   */
  async createPlatform(
    ctx: TenantContext,
    dto: CreatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    try {
      const row = await this.queryOne<IntegrationRouteRow>(
        ctx,
        `INSERT INTO integration_routes (
           capability_code, country_code, organization_id, priority,
           capability_id, fallback_kind, is_enabled, route_scope
         ) VALUES (
           $1, $2::char(2), NULL, $3, $4::uuid, $5, $6, $7
         )
         RETURNING ${ROUTE_COLUMNS}`,
        [
          dto.capabilityCode,
          dto.countryCode ?? null,
          dto.priority,
          dto.capabilityId ?? null,
          dto.fallbackKind ?? null,
          dto.isEnabled ?? true,
          dto.routeScope,
        ],
      );
      if (!row) throw new Error('Route insert did not return a row');
      return row;
    } catch (error) {
      throw mapRouteWriteError(error, 'create');
    }
  }

  /**
   * Insère une route organisationnelle avec la propriété liée depuis le
   * contexte authentifié; le client ne choisit ni l’organisation ni la portée.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID propriétaire issu de `RequestContext`.
   * @param dto Champs de route validés, sans portée ni propriété.
   * @returns Projection de la route persistée.
   * @throws ConflictException si la priorité existe déjà dans cette portée.
   * @throws UnprocessableEntityException si une référence est invalide.
   */
  async createOrganization(
    ctx: TenantContext,
    organizationId: string,
    dto: CreateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteRow> {
    try {
      const row = await this.queryOne<IntegrationRouteRow>(
        ctx,
        `INSERT INTO integration_routes (
           capability_code, country_code, organization_id, priority,
           capability_id, fallback_kind, is_enabled, route_scope
         ) VALUES (
           $1, NULL, $2::uuid, $3, $4::uuid, $5, $6, 'organization'
         )
         RETURNING ${ROUTE_COLUMNS}`,
        [
          dto.capabilityCode,
          organizationId,
          dto.priority,
          dto.capabilityId ?? null,
          dto.fallbackKind ?? null,
          dto.isEnabled ?? true,
        ],
      );
      if (!row) throw new Error('Route insert did not return a row');
      return row;
    } catch (error) {
      throw mapRouteWriteError(error, 'create');
    }
  }

  /**
   * Modifie une route plateforme/pays par UUID en limitant la portée dans
   * le prédicat SQL.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id UUID de la route.
   * @param dto Patch non vide validé.
   * @returns Ligne modifiée, ou null si absente/hors portée plateforme.
   */
  async updatePlatform(
    ctx: TenantContext,
    id: string,
    dto: UpdatePlatformIntegrationRouteDto,
  ): Promise<IntegrationRouteRow | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];
    for (const [key, value] of Object.entries(dto)) {
      if (!Object.hasOwn(PLATFORM_UPDATE_COLUMNS, key) || value === undefined) {
        continue;
      }
      const column =
        PLATFORM_UPDATE_COLUMNS[key as keyof UpdatePlatformIntegrationRouteDto];
      const cast = key === 'countryCode' ? '::char(2)' : '';
      params.push(value);
      assignments.push(`${column} = $${params.length}${cast}`);
    }
    return this.updateRoute(
      ctx,
      id,
      assignments,
      params,
      `route_scope IN ('platform', 'country')`,
      'update',
    );
  }

  /**
   * Modifie uniquement une route de l’organisation active. L’UUID de
   * propriété est un paramètre SQL et ne vient jamais du DTO.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID propriétaire issu de `RequestContext`.
   * @param id UUID de la route.
   * @param dto Patch non vide validé.
   * @returns Ligne modifiée, ou null si absente/étrangère au tenant.
   */
  async updateOrganization(
    ctx: TenantContext,
    organizationId: string,
    id: string,
    dto: UpdateOrganizationIntegrationRouteDto,
  ): Promise<IntegrationRouteRow | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];
    for (const [key, value] of Object.entries(dto)) {
      if (
        !Object.hasOwn(ORGANIZATION_UPDATE_COLUMNS, key) ||
        value === undefined
      ) {
        continue;
      }
      const column =
        ORGANIZATION_UPDATE_COLUMNS[
          key as keyof UpdateOrganizationIntegrationRouteDto
        ];
      params.push(value);
      assignments.push(`${column} = $${params.length}`);
    }
    return this.updateRoute(
      ctx,
      id,
      assignments,
      params,
      `organization_id = $${params.push(organizationId)}::uuid AND route_scope = 'organization'`,
      'update',
    );
  }

  /**
   * Supprime une route plateforme/pays sans contourner les clés étrangères.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id UUID de la route.
   * @returns true si une ligne a été supprimée, sinon false.
   * @throws ConflictException si une ressource dépendante bloque la suppression.
   */
  async deletePlatform(ctx: TenantContext, id: string): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          `DELETE FROM integration_routes
            WHERE id = $1
              AND route_scope IN ('platform', 'country')`,
          [id],
        )) > 0
      );
    } catch (error) {
      throw mapRouteWriteError(error, 'delete');
    }
  }

  /**
   * Supprime une route uniquement si elle appartient à l’organisation
   * authentifiée.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID propriétaire issu de `RequestContext`.
   * @param id UUID de la route.
   * @returns true si une ligne a été supprimée, sinon false.
   * @throws ConflictException si une ressource dépendante bloque la suppression.
   */
  async deleteOrganization(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          `DELETE FROM integration_routes
            WHERE id = $1
              AND organization_id = $2
              AND route_scope = 'organization'`,
          [id, organizationId],
        )) > 0
      );
    } catch (error) {
      throw mapRouteWriteError(error, 'delete');
    }
  }

  /**
   * Construit une mise à jour à partir de colonnes statiques et de valeurs
   * paramétrées, puis retourne la projection dans la portée demandée.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id UUID de la route à modifier.
   * @param assignments Affectations constituées uniquement de colonnes autorisées.
   * @param params Valeurs liées aux marqueurs SQL positionnels.
   * @param scopePredicate Prédicat de portée construit côté serveur.
   * @param operation Type d’écriture utilisé pour traduire les contraintes.
   * @returns Route modifiée ou `null` si elle est absente ou hors portée.
   * @throws Error si le schéma validé produit un patch sans champ.
   */
  private async updateRoute(
    ctx: TenantContext,
    id: string,
    assignments: string[],
    params: unknown[],
    scopePredicate: string,
    operation: RouteWriteOperation,
  ): Promise<IntegrationRouteRow | null> {
    if (assignments.length === 0) {
      throw new Error('Route update schema accepted an empty patch');
    }
    params.push(id);
    const idParam = `$${params.length}`;
    try {
      return await this.queryOne<IntegrationRouteRow>(
        ctx,
        `UPDATE integration_routes
            SET ${assignments.join(', ')}
          WHERE id = ${idParam}
            AND ${scopePredicate}
          RETURNING ${ROUTE_COLUMNS}`,
        params,
      );
    } catch (error) {
      throw mapRouteWriteError(error, operation);
    }
  }
}

/**
 * Prépare la page keyset et sérialise l’UUID de sa dernière ligne.
 *
 * @param rows Résultats SQL avec une éventuelle ligne de prélecture.
 * @param limit Taille de page validée.
 * @returns Lignes retenues et curseur opaque de la dernière ligne.
 */
function makePage(
  rows: IntegrationRouteRow[],
  limit: number,
): IntegrationRoutePage {
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const last = pageRows.at(-1);
  return {
    rows: pageRows,
    nextCursor: hasMore && last ? encodeRouteCursor(last.id) : null,
  };
}

/**
 * Encode l’UUID d’une route en curseur opaque compact. L’ordre UUID est stable
 * et total puisque la table ne possède pas de date de création.
 *
 * @param id UUID de la dernière ligne retournée.
 * @returns Curseur base64url utilisable dans une URL.
 */
function encodeRouteCursor(id: string): string {
  return Buffer.from(JSON.stringify({ id }), 'utf8').toString('base64url');
}

/**
 * Décode et valide le curseur UUID avant de construire la requête SQL.
 *
 * @param cursor Jeton de continuation fourni par le client.
 * @returns UUID valide servant de borne exclusive décroissante.
 * @throws BadRequestException si le curseur est mal formé.
 */
function decodeRouteCursor(cursor: string): string {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('encoding');
    const decoded: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    if (typeof decoded !== 'object' || decoded === null) {
      throw new Error('payload');
    }
    const id = cursorIdSchema.parse((decoded as { id?: unknown }).id);
    return id;
  } catch {
    // Le détail de la charge invalide n’est jamais renvoyé au client.
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne correspond pas à une route valide.',
      code: 'integrations.route_cursor_invalid',
    });
  }
}

/**
 * Traduit les contraintes PostgreSQL reconnues en erreurs de route sûres.
 * Les échecs inconnus restent traités par le chemin d’erreur central.
 *
 * @param error Erreur du pilote à examiner.
 * @param operation Opération permettant de distinguer les erreurs de clé étrangère.
 * @returns Exception HTTP sûre, ou l’erreur d’origine si non reconnue.
 */
function mapRouteWriteError(
  error: unknown,
  operation: RouteWriteOperation,
): unknown {
  if (!isPgError(error)) return error;
  if (error.code === '23505') {
    return new ConflictException({
      type: 'https://guc.cm/errors/integration-route-priority-conflict',
      title: 'Priorité de route déjà utilisée',
      status: 409,
      detail:
        'Une route de même capacité et de même priorité existe déjà dans cette portée.',
      code: 'integrations.route_priority_conflict',
    });
  }
  if (error.code === '23503') {
    return operation === 'delete'
      ? new ConflictException({
          type: 'https://guc.cm/errors/integration-route-in-use',
          title: 'Route encore utilisée',
          status: 409,
          detail:
            'Cette route ne peut pas être supprimée car une ressource la référence.',
          code: 'integrations.route_in_use',
        })
      : new UnprocessableEntityException({
          type: 'https://guc.cm/errors/integration-route-reference-invalid',
          title: 'Référence de route invalide',
          status: 422,
          detail:
            'La capacité, le type de capacité ou le pays référencé est introuvable.',
          code: 'integrations.route_reference_invalid',
        });
  }
  if (error.code === '23514') {
    return new UnprocessableEntityException({
      type: 'https://guc.cm/errors/integration-route-configuration-invalid',
      title: 'Configuration de route invalide',
      status: 422,
      detail:
        'La capacité sélectionnée ne correspond pas au type de capacité demandé.',
      code: 'integrations.route_configuration_invalid',
    });
  }
  return error;
}
