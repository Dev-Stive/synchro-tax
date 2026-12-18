/**
 * Dépôt SQL des états de disjoncteur persistés pour les intégrations.
 *
 * Ce dépôt est volontairement en lecture seule. La fonction
 * `record_integration_result` et le flux d’exécution gèrent les transitions;
 * des écritures génériques contourneraient les invariants du disjoncteur.
 *
 * Les requêtes utilisent le contexte authentifié, des filtres paramétrés et
 * des projections explicites. Les identifiants de connexion et charges brutes
 * des fournisseurs ne sont jamais sélectionnés.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { z } from 'zod';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { ListIntegrationHealthQuery } from './health.dto';
import type { CircuitState } from './health.dto';

/** Projection sans secret reliant l’état à la capacité et à ses parents. */
export interface IntegrationHealthRecord {
  /** Clé primaire de `integration_health` et UUID de la capacité référencée. */
  capabilityId: string;
  /** Code stable du type de capacité. */
  capabilityCode: string;
  /** État actuel du disjoncteur. */
  state: CircuitState;
  /** Nombre d’échecs consécutifs depuis le dernier succès. */
  consecutiveFailures: number;
  /** Date de la dernière exécution réussie, ou null. */
  lastSuccessAt: string | null;
  /** Date de la dernière exécution échouée, ou null. */
  lastFailureAt: string | null;
  /** Code normalisé de la dernière erreur, ou null. */
  lastErrorCode: string | null;
  /** Date d’ouverture du disjoncteur, ou null. */
  openedAt: string | null;
  /** Date à partir de laquelle une sonde est permise, ou null. */
  nextProbeAt: string | null;
  /** Date de la dernière mise à jour de l’enregistrement de santé. */
  updatedAt: string;
  /** UUID de la connexion parente. */
  connectionId: string;
  /** Code stable de la connexion parente. */
  connectionCode: string;
  /** Environnement de la connexion parente. */
  connectionEnvironment: 'sandbox' | 'production';
  /** UUID fournisseur, ou null pour une connexion système. */
  providerId: string | null;
  /** Code fournisseur, ou null pour une connexion système. */
  providerCode: string | null;
  /** Mode d’exécution configuré pour la capacité. */
  capabilityMode: 'live' | 'sandbox' | 'assisted' | 'disabled';
  /** Indique si le routage peut sélectionner cette capacité. */
  capabilityEnabled: boolean;
}

/** Page d’états de santé et curseur keyset facultatif. */
export interface IntegrationHealthPage {
  /** Lignes ordonnées selon `capability_id ASC`. */
  rows: IntegrationHealthRecord[];
  /** Curseur opaque de la page suivante, ou null en fin de liste. */
  nextCursor: string | null;
}

/** Projection publique explicite, sans colonnes sensibles de connexion. */
const HEALTH_COLUMNS = `
  h.capability_id AS "capabilityId",
  cap.capability_code AS "capabilityCode",
  h.state::text AS state,
  h.consecutive_failures AS "consecutiveFailures",
  to_char(h.last_success_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastSuccessAt",
  to_char(h.last_failure_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "lastFailureAt",
  h.last_error_code AS "lastErrorCode",
  to_char(h.opened_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "openedAt",
  to_char(h.next_probe_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "nextProbeAt",
  to_char(h.updated_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "updatedAt",
  conn.id AS "connectionId",
  conn.code AS "connectionCode",
  conn.environment::text AS "connectionEnvironment",
  conn.provider_id AS "providerId",
  provider.code AS "providerCode",
  cap.mode::text AS "capabilityMode",
  cap.is_enabled AS "capabilityEnabled"
`;

/** Jointures communes aux projections de liste et de détail. */
const HEALTH_FROM = `
  FROM integration_health h
  JOIN integration_capabilities cap ON cap.id = h.capability_id
  JOIN integration_connections conn ON conn.id = cap.connection_id
  LEFT JOIN integration_providers provider ON provider.id = conn.provider_id
`;

/** Valide l’UUID contenu dans le curseur opaque de pagination. */
const cursorIdSchema = z.uuid();

/** Adaptateur de persistance en lecture seule pour la santé des intégrations. */
@Injectable()
export class IntegrationHealthRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel partagé pour l’accès authentifié.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Charge l’état persisté associé à sa clé primaire de capacité.
   *
   * @param ctx Contexte authentifié transmis à l’exécuteur tenant.
   * @param capabilityId UUID de capacité et clé primaire de la table santé.
   * @returns Projection jointe sans secret, ou null si l’état est absent.
   */
  findByCapabilityId(
    ctx: TenantContext,
    capabilityId: string,
  ): Promise<IntegrationHealthRecord | null> {
    return this.queryOne<IntegrationHealthRecord>(
      ctx,
      `SELECT ${HEALTH_COLUMNS}
         ${HEALTH_FROM}
        WHERE h.capability_id = $1`,
      [capabilityId],
    );
  }

  /**
   * Liste les états avec filtres exacts et pagination keyset par UUID stable.
   * Une ligne absente n’est pas synthétisée en état `closed`: aucune exécution
   * n’a encore produit de résultat persisté pour cette capacité.
   *
   * @param ctx Contexte authentifié transmis à l’exécuteur tenant.
   * @param query Filtres et paramètres de pagination validés.
   * @returns Au plus `query.limit` lignes et un curseur opaque facultatif.
   * @throws BadRequestException si le curseur est mal formé.
   */
  async list(
    ctx: TenantContext,
    query: ListIntegrationHealthQuery,
  ): Promise<IntegrationHealthPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.state) {
      filters.push(`h.state = ${addParam(query.state)}::circuit_state`);
    }
    if (query.capabilityCode) {
      filters.push(`cap.capability_code = ${addParam(query.capabilityCode)}`);
    }
    if (query.connectionId) {
      filters.push(`conn.id = ${addParam(query.connectionId)}::uuid`);
    }
    if (query.providerId) {
      filters.push(`conn.provider_id = ${addParam(query.providerId)}::uuid`);
    }
    if (query.cursor) {
      filters.push(
        `h.capability_id > ${addParam(decodeHealthCursor(query.cursor))}::uuid`,
      );
    }

    params.push(query.limit + 1);
    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await this.query<IntegrationHealthRecord>(
      ctx,
      `SELECT ${HEALTH_COLUMNS}
         ${HEALTH_FROM}
         ${whereSql}
        ORDER BY h.capability_id ASC
        LIMIT $${params.length}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor:
        hasMore && last ? encodeHealthCursor(last.capabilityId) : null,
    };
  }
}

/**
 * Encode un UUID de capacité dans un curseur opaque compatible URL.
 *
 * @param capabilityId UUID de la dernière ligne de la page courante.
 * @returns Curseur de continuation encodé en base64url.
 */
function encodeHealthCursor(capabilityId: string): string {
  return Buffer.from(JSON.stringify({ id: capabilityId }), 'utf8').toString(
    'base64url',
  );
}

/**
 * Décode et valide le curseur keyset avant sa transmission à SQL.
 *
 * @param cursor Curseur opaque reçu du client API.
 * @returns UUID valide servant de borne exclusive de pagination.
 * @throws BadRequestException si l’encodage ou la charge UUID est invalide.
 */
function decodeHealthCursor(cursor: string): string {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('Invalid encoding');
    const decoded = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { id?: unknown };
    const parsedId = cursorIdSchema.safeParse(decoded.id);
    if (!parsedId.success) throw new Error('Invalid cursor UUID');
    return parsedId.data;
  } catch {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail:
        'Le curseur ne correspond pas à un identifiant de capacité valide.',
      code: 'integrations.health_cursor_invalid',
    });
  }
}
