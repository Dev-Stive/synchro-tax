/**
 * Adaptateur SQL de `integration_capabilities`.
 *
 * Cette table ne contient aucun horodatage de création/modification. Les
 * listes utilisent donc la clé UUID comme ordre keyset stable. Toutes les
 * projections restent explicites et les écritures traduisent les contraintes
 * attendues sans propager de détail PostgreSQL.
 */
import { Buffer } from 'node:buffer';

import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { z } from 'zod';

import { isPgError } from '../../../database/pg-errors';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  CapabilityMode,
  CreateCapabilityDto,
  ListCapabilitiesQuery,
  UpdateCapabilityDto,
} from './capabilities.dto';

/** Parent de connexion vérifié avant de gérer une capacité imbriquée. */
export interface CapabilityConnection {
  /** UUID de la connexion. */
  id: string;
  /** UUID du fournisseur, null pour les connexions globales. */
  providerId: string | null;
  /** Code fournisseur lisible, null pour les connexions globales. */
  providerCode: string | null;
  /** Code stable de la connexion. */
  code: string;
  /** Environnement déclaré par la connexion. */
  environment: 'sandbox' | 'production';
  /** État opérationnel de la connexion. */
  isEnabled: boolean;
  /** Confirmation humaine de l'accès fournisseur. */
  accessConfirmed: boolean;
}

/** Entrée du catalogue seedé, consultée avant une création. */
export interface CapabilityTypeRecord {
  /** Code primaire du type de capacité. */
  code: string;
  /** Catégorie fonctionnelle du type. */
  category: string;
  /** Description éditoriale du type. */
  description: string;
}

/** Projection SQL publique enrichie par les métadonnées des parents. */
export interface CapabilityRecord {
  /** UUID primaire de la capacité. */
  id: string;
  /** UUID du fournisseur, null si la connexion est globale. */
  providerId: string | null;
  /** Code fournisseur, null si la connexion est globale. */
  providerCode: string | null;
  /** UUID de la connexion parente. */
  connectionId: string;
  /** Code stable de la connexion parente. */
  connectionCode: string;
  /** Environnement de la connexion parente. */
  connectionEnvironment: 'sandbox' | 'production';
  /** État opérationnel de la connexion parente. */
  connectionEnabled: boolean;
  /** Confirmation préalable de l'accès au fournisseur. */
  accessConfirmed: boolean;
  /** Type métier référencé dans le catalogue seedé. */
  capabilityCode: string;
  /** Catégorie du type référencé. */
  category: string;
  /** Description du type référencé. */
  description: string;
  /** Mode d'exécution configuré. */
  mode: CapabilityMode;
  /** État d'activation de la capacité. */
  isEnabled: boolean;
  /** Timeout effectif en millisecondes. */
  timeoutMs: number;
  /** Nombre de reprises configuré. */
  maxRetries: number;
  /** Seuil du disjoncteur. */
  breakerThreshold: number;
  /** Refroidissement du disjoncteur en secondes. */
  breakerCooldownSeconds: number;
  /** Date de dernière vérification système, ou null. */
  lastVerifiedAt: string | null;
}

/** Page keyset produite par une requête de liste. */
export interface CapabilityPage {
  /** Lignes retournées dans l'ordre UUID croissant. */
  rows: CapabilityRecord[];
  /** Curseur de continuation opaque, ou null en fin de liste. */
  nextCursor: string | null;
}

/** Projection sans secret des paramètres de connexion et de son fournisseur. */
const CONNECTION_COLUMNS = `
  c.id,
  c.provider_id AS "providerId",
  p.code AS "providerCode",
  c.code,
  c.environment::text AS environment,
  c.is_enabled AS "isEnabled",
  c.access_confirmed AS "accessConfirmed"
`;

/** Projection commune à toutes les lectures de capacité. */
const CAPABILITY_COLUMNS = `
  cap.id,
  conn.provider_id AS "providerId",
  provider.code AS "providerCode",
  cap.connection_id AS "connectionId",
  conn.code AS "connectionCode",
  conn.environment::text AS "connectionEnvironment",
  conn.is_enabled AS "connectionEnabled",
  conn.access_confirmed AS "accessConfirmed",
  cap.capability_code AS "capabilityCode",
  capability_type.category,
  capability_type.description,
  cap.mode::text AS mode,
  cap.is_enabled AS "isEnabled",
  cap.timeout_ms AS "timeoutMs",
  cap.max_retries AS "maxRetries",
  cap.breaker_threshold AS "breakerThreshold",
  cap.breaker_cooldown_seconds AS "breakerCooldownSeconds",
  to_char(
    cap.last_verified_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD\"T\"HH24:MI:SS.US\"Z\"'
  ) AS "lastVerifiedAt"
`;

/** Correspondance fixe des champs patchables vers les colonnes SQL. */
const UPDATE_COLUMNS: Record<keyof UpdateCapabilityDto, string> = {
  mode: 'mode',
  isEnabled: 'is_enabled',
  timeoutMs: 'timeout_ms',
  maxRetries: 'max_retries',
  breakerThreshold: 'breaker_threshold',
  breakerCooldownSeconds: 'breaker_cooldown_seconds',
};

/** Validation du contenu UUID extrait d'un curseur base64url. */
const cursorIdSchema = z.uuid();

/**
 * Dépôt SQL des capacités d'intégration.
 *
 * L'accès est réservé aux handlers plateforme; le contexte authentifié est
 * néanmoins transmis à chaque requête pour respecter le runner transactionnel
 * partagé et ses paramètres de session.
 */
@Injectable()
export class CapabilitiesRepository extends SqlRepository {
  /**
   * Injecte le runner PostgreSQL transactionnel commun.
   *
   * @param runner Runner tenant utilisé par tous les dépôts de la feature.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Indique si un fournisseur existe.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param providerId UUID du fournisseur recherché.
   * @returns true si le fournisseur est présent.
   */
  async providerExists(
    ctx: TenantContext,
    providerId: string,
  ): Promise<boolean> {
    const row = await this.queryOne<{ exists: boolean }>(
      ctx,
      'SELECT EXISTS (SELECT 1 FROM integration_providers WHERE id = $1) AS exists',
      [providerId],
    );
    return row?.exists === true;
  }

  /**
   * Charge un type depuis le catalogue de référence non modifiable par l'API.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param code Code stable du type de capacité.
   * @returns Métadonnées catalogue, ou null si le code n'existe pas.
   */
  findCapabilityType(
    ctx: TenantContext,
    code: string,
  ): Promise<CapabilityTypeRecord | null> {
    return this.queryOne<CapabilityTypeRecord>(
      ctx,
      `SELECT code, category, description
         FROM integration_capability_types
        WHERE code = $1`,
      [code],
    );
  }

  /**
   * Charge une connexion et vérifie au besoin son fournisseur parent.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param connectionId UUID de la connexion recherchée.
   * @param providerId UUID parent facultatif pour une URI imbriquée.
   * @returns Projection non secrète, ou null si connexion/parent absent.
   */
  findConnection(
    ctx: TenantContext,
    connectionId: string,
    providerId?: string,
  ): Promise<CapabilityConnection | null> {
    const params: unknown[] = [connectionId];
    const parentFilter = providerId
      ? `AND c.provider_id = $${params.push(providerId)}`
      : '';
    return this.queryOne<CapabilityConnection>(
      ctx,
      `SELECT ${CONNECTION_COLUMNS}
         FROM integration_connections c
         LEFT JOIN integration_providers p ON p.id = c.provider_id
        WHERE c.id = $1
          ${parentFilter}`,
      params,
    );
  }

  /**
   * Charge une capacité par UUID avec filtres de parent facultatifs.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param id UUID de la capacité.
   * @param connectionId UUID parent facultatif.
   * @param providerId UUID du fournisseur parent facultatif.
   * @returns Projection complète, ou null si la relation ne correspond pas.
   */
  findById(
    ctx: TenantContext,
    id: string,
    connectionId?: string,
    providerId?: string,
  ): Promise<CapabilityRecord | null> {
    const params: unknown[] = [id];
    const filters = ['cap.id = $1'];
    if (connectionId) {
      filters.push(`cap.connection_id = $${params.push(connectionId)}`);
    }
    if (providerId) {
      filters.push(`conn.provider_id = $${params.push(providerId)}`);
    }
    return this.queryOne<CapabilityRecord>(
      ctx,
      `SELECT ${CAPABILITY_COLUMNS}
         FROM integration_capabilities cap
         JOIN integration_connections conn ON conn.id = cap.connection_id
         LEFT JOIN integration_providers provider ON provider.id = conn.provider_id
         JOIN integration_capability_types capability_type
           ON capability_type.code = cap.capability_code
        WHERE ${filters.join(' AND ')}`,
      params,
    );
  }

  /**
   * Recherche les capacités selon les filtres et la pagination keyset UUID.
   *
   * Une ligne supplémentaire indique l'existence d'une page suivante.
   * Aucun horodatage absent du schéma n'est utilisé pour le tri.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param query Filtres Zod validés et taille de page effective.
   * @returns Lignes de la page et curseur opaque de continuation éventuel.
   * @throws BadRequestException lorsque le curseur est mal formé.
   */
  async list(
    ctx: TenantContext,
    query: ListCapabilitiesQuery,
  ): Promise<CapabilityPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.connectionId) {
      filters.push(`cap.connection_id = ${addParam(query.connectionId)}`);
    }
    if (query.providerId) {
      filters.push(`conn.provider_id = ${addParam(query.providerId)}`);
    }
    if (query.capabilityCode) {
      filters.push(`cap.capability_code = ${addParam(query.capabilityCode)}`);
    }
    if (query.mode) {
      filters.push(`cap.mode = ${addParam(query.mode)}::integration_mode`);
    }
    if (query.isEnabled !== undefined) {
      filters.push(`cap.is_enabled = ${addParam(query.isEnabled === 'true')}`);
    }

    const cursorId = query.cursor ? decodeCapabilityCursor(query.cursor) : null;
    if (cursorId) {
      filters.push(`cap.id > ${addParam(cursorId)}::uuid`);
    }

    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    params.push(query.limit + 1);
    const rows = await this.query<CapabilityRecord>(
      ctx,
      `SELECT ${CAPABILITY_COLUMNS}
         FROM integration_capabilities cap
         JOIN integration_connections conn ON conn.id = cap.connection_id
         LEFT JOIN integration_providers provider ON provider.id = conn.provider_id
         JOIN integration_capability_types capability_type
           ON capability_type.code = cap.capability_code
         ${whereSql}
        ORDER BY cap.id ASC
        LIMIT $${params.length}`,
      params,
    );
    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor: hasMore && last ? encodeCapabilityCursor(last.id) : null,
    };
  }

  /**
   * Crée une capacité rattachée à une connexion existante.
   *
   * L'insertion et la lecture de la projection sont réalisées dans la même
   * transaction. Le trigger SQL revalide les invariants live/sandbox.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param connectionId UUID de connexion issu du chemin.
   * @param dto Charge de création validée par Zod.
   * @returns Projection complète de la nouvelle capacité.
   */
  async create(
    ctx: TenantContext,
    connectionId: string,
    dto: CreateCapabilityDto,
  ): Promise<CapabilityRecord> {
    try {
      return await this.withTenant(ctx, async (q) => {
        const inserted = await q.query<{ id: string }>(
          `INSERT INTO integration_capabilities (
             connection_id, capability_code, mode, is_enabled, timeout_ms,
             max_retries, breaker_threshold, breaker_cooldown_seconds
           ) VALUES (
             $1, $2, $3::integration_mode, $4, $5, $6, $7, $8
           )
           RETURNING id`,
          [
            connectionId,
            dto.capabilityCode,
            dto.mode,
            dto.isEnabled,
            dto.timeoutMs,
            dto.maxRetries,
            dto.breakerThreshold,
            dto.breakerCooldownSeconds,
          ],
        );
        const id = inserted.rows[0]?.id;
        if (!id) throw new Error('Capability insert did not return an id');

        const result = await q.query<CapabilityRecord>(
          `SELECT ${CAPABILITY_COLUMNS}
             FROM integration_capabilities cap
             JOIN integration_connections conn ON conn.id = cap.connection_id
             LEFT JOIN integration_providers provider ON provider.id = conn.provider_id
             JOIN integration_capability_types capability_type
               ON capability_type.code = cap.capability_code
            WHERE cap.id = $1`,
          [id],
        );
        const record = result.rows[0];
        if (!record) throw new Error('Created capability could not be read');
        return record;
      });
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  /**
   * Met à jour seulement les paramètres modifiables d'une capacité.
   *
   * Le `capabilityCode` est intentionnellement immuable : des routes peuvent
   * référencer l'UUID et le code conjointement.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param id UUID de la capacité.
   * @param connectionId UUID parent attendu.
   * @param providerId UUID du fournisseur parent attendu.
   * @param dto Champs de patch validés.
   * @returns Projection mise à jour, ou null si la relation n'existe plus.
   */
  async update(
    ctx: TenantContext,
    id: string,
    connectionId: string,
    providerId: string,
    dto: UpdateCapabilityDto,
  ): Promise<CapabilityRecord | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(dto)) {
      if (value === undefined || !isUpdateField(key)) continue;
      values.push(value);
      const cast = key === 'mode' ? '::integration_mode' : '';
      assignments.push(`${UPDATE_COLUMNS[key]} = $${values.length}${cast}`);
    }

    if (assignments.length === 0) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/integration-capability-update-empty',
        title: 'Modification vide',
        status: 400,
        detail: 'Au moins un paramètre modifiable doit être fourni.',
        code: 'integrations.capability_update_empty',
      });
    }

    values.push(id, connectionId, providerId);
    try {
      return await this.withTenant(ctx, async (q) => {
        const updated = await q.query<{ id: string }>(
          `UPDATE integration_capabilities cap
              SET ${assignments.join(', ')}
             FROM integration_connections conn
            WHERE cap.id = $${values.length - 2}
              AND cap.connection_id = $${values.length - 1}
              AND conn.id = cap.connection_id
              AND conn.provider_id = $${values.length}
          RETURNING cap.id`,
          values,
        );
        const updatedId = updated.rows[0]?.id;
        if (!updatedId) return null;

        const result = await q.query<CapabilityRecord>(
          `SELECT ${CAPABILITY_COLUMNS}
             FROM integration_capabilities cap
             JOIN integration_connections conn ON conn.id = cap.connection_id
             LEFT JOIN integration_providers provider ON provider.id = conn.provider_id
             JOIN integration_capability_types capability_type
               ON capability_type.code = cap.capability_code
            WHERE cap.id = $1`,
          [updatedId],
        );
        const record = result.rows[0];
        if (!record) throw new Error('Updated capability could not be read');
        return record;
      });
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  /**
   * Supprime une capacité désactivée.
   *
   * La FK des routes reste restrictive; seul l'état calculé de santé est
   * supprimé en cascade par le schéma.
   *
   * @param ctx Contexte authentifié transmis au runner SQL.
   * @param id UUID de la capacité.
   * @param connectionId UUID parent attendu.
   * @param providerId UUID du fournisseur parent attendu.
   * @returns true si la ligne a été supprimée.
   * @throws ConflictException si la capacité est active ou référencée.
   */
  async delete(
    ctx: TenantContext,
    id: string,
    connectionId: string,
    providerId: string,
  ): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          `DELETE FROM integration_capabilities cap
            USING integration_connections conn
            WHERE cap.id = $1
              AND cap.connection_id = $2
              AND conn.id = cap.connection_id
              AND conn.provider_id = $3
              AND cap.is_enabled = false`,
          [id, connectionId, providerId],
        )) > 0
      );
    } catch (error) {
      if (isPgError(error) && error.code === '23503') {
        throw new ConflictException({
          type: 'https://guc.cm/errors/integration-capability-in-use',
          title: 'Capacité encore référencée',
          status: 409,
          detail:
            'Cette capacité ne peut pas être supprimée tant qu’une route l’utilise.',
          code: 'integrations.capability_in_use',
        });
      }
      throw error;
    }
  }

  /**
   * Traduit les violations attendues des contraintes de capacité.
   *
   * @param error Erreur PostgreSQL d'une écriture.
   * @throws ConflictException si le couple connexion/type existe déjà.
   * @throws BadRequestException si le type ou le mode viole le schéma.
   */
  private translateWriteError(error: unknown): never {
    if (isPgError(error) && error.code === '23505') {
      throw new ConflictException({
        type: 'https://guc.cm/errors/integration-capability-conflict',
        title: 'Capacité déjà configurée',
        status: 409,
        detail:
          'Cette connexion possède déjà une configuration pour ce type de capacité.',
        code: 'integrations.capability_conflict',
      });
    }
    if (
      isPgError(error) &&
      typeof error.code === 'string' &&
      ['23503', '23514', '22P02'].includes(error.code)
    ) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/integration-capability-invalid',
        title: 'Configuration de capacité invalide',
        status: 400,
        detail:
          'Le type de capacité ou sa configuration ne respecte pas les références et règles disponibles.',
        code: 'integrations.capability_invalid',
      });
    }
    throw error;
  }
}

/**
 * Encode l'UUID de fin de page dans un curseur base64url opaque.
 *
 * @param id UUID de la dernière capacité retournée.
 * @returns Curseur utilisable directement dans une URL.
 */
function encodeCapabilityCursor(id: string): string {
  return Buffer.from(JSON.stringify({ id }), 'utf8').toString('base64url');
}

/**
 * Décode et valide un curseur keyset par UUID.
 *
 * @param cursor Valeur opaque fournie par le client.
 * @returns UUID qui devient la borne exclusive de la requête.
 * @throws BadRequestException si la forme ou l'UUID est invalide.
 */
function decodeCapabilityCursor(cursor: string): string {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('Invalid encoding');
    const decoded = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { id?: unknown };
    const parsedId = cursorIdSchema.safeParse(decoded.id);
    if (!parsedId.success) throw new Error('Invalid cursor id');
    return parsedId.data;
  } catch {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne correspond pas à une capacité valide.',
      code: 'integrations.capability_cursor_invalid',
    });
  }
}

/**
 * Vérifie qu'une propriété patchée a une correspondance SQL déclarée.
 *
 * @param key Clé du DTO obtenue par énumération.
 * @returns true lorsque la colonne est explicitement autorisée.
 */
function isUpdateField(key: string): key is keyof UpdateCapabilityDto {
  return Object.hasOwn(UPDATE_COLUMNS, key);
}
