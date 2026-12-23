/**
 * Dépôt SQL en lecture seule du journal append-only des échanges.
 *
 * Toutes les lectures utilisent les transactions authentifiées et une
 * projection explicite. Les colonnes `request_meta`, `response_meta` et
 * `fallback_reason` sont volontairement exclues, car elles peuvent contenir
 * des données personnelles ou des secrets.
 */
import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { z } from 'zod';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListConnectionExchangesQuery,
  ListExchangesQuery,
} from './exchanges.dto';

/** Projection non sensible d’une ligne du journal des échanges. */
export interface ExchangeRecord {
  /** Identifiant bigint décimal conservé sous forme de chaîne. */
  id: string;
  /** UUID de la connexion à l’origine ou à la destination de l’échange. */
  connectionId: string | null;
  /** Code public de la connexion, ou null pour un événement de routage sans connexion. */
  connectionCode: string | null;
  /** Environnement déclaré pour la connexion, ou null sans connexion. */
  connectionEnvironment: 'sandbox' | 'production' | null;
  /** UUID du fournisseur parent, ou null. */
  providerId: string | null;
  /** Code public du fournisseur parent, ou null. */
  providerCode: string | null;
  /** Direction de l’échange. */
  direction: 'outbound' | 'inbound';
  /** Opération normalisée, bornée par la projection SQL. */
  operation: string;
  /** UUID de corrélation éventuel. */
  correlationId: string | null;
  /** Type d’objet métier associé, ou null. */
  relatedObjectType: string | null;
  /** UUID de l’objet métier associé, ou null. */
  relatedObjectId: string | null;
  /** Code de capacité associé, ou null. */
  capabilityCode: string | null;
  /** Rang de route, ou null si sans objet. */
  routeStep: number | null;
  /** Numéro de tentative consigné. */
  attemptNo: number;
  /** Statut HTTP distant observé, ou null. */
  httpStatus: number | null;
  /** Code d’erreur normalisé, ou null. */
  errorCode: string | null;
  /** Durée de l’échange en millisecondes, ou null. */
  durationMs: number | null;
  /** Horodatage UTC sérialisé avec précision microseconde. */
  occurredAt: string;
}

/** Page du journal et curseur opaque de continuation éventuel. */
export interface ExchangesPage {
  /** Lignes de la page, ordonnées par date et identifiant décroissants. */
  rows: ExchangeRecord[];
  /** Curseur de la page suivante, ou null en fin de liste. */
  nextCursor: string | null;
}

/**
 * Données minimisées pour créer un échange depuis un worker, un adaptateur
 * applicatif ou l’exécuteur central. Ce contrat n’est pas une route HTTP.
 */
export interface CreateExchangeInput {
  /** Connexion d’intégration exacte; null pour un événement de routage sans fournisseur. */
  connectionId: string | null;
  /** Sens de l’appel ou de l’événement. */
  direction: 'outbound' | 'inbound';
  /** Opération stable, par exemple `payment.collect` ou `payment.webhook`. */
  operation: string;
  /** UUID conservé entre les étapes d’un même traitement. */
  correlationId: string;
  /** Objet métier concerné, si l’appel est rattaché à une ressource. */
  relatedObject?: { type: string; id: string };
  /** Métadonnées de requête expurgées de secrets et de données personnelles. */
  requestMeta?: Readonly<Record<string, unknown>>;
  /** Métadonnées de réponse expurgées de secrets et de données personnelles. */
  responseMeta?: Readonly<Record<string, unknown>>;
  /** Code HTTP distant, ou null pour un événement sans réponse HTTP distante. */
  httpStatus?: number | null;
  /** Code d’erreur normalisé, ou null si l’échange n’a pas échoué. */
  errorCode?: string | null;
  /** Durée de l’opération en millisecondes, ou null si inconnue. */
  durationMs?: number | null;
  /** Capacité déclarée dans `integration_capability_types`. */
  capabilityCode?: string | null;
  /** Étape de route, ou null pour un événement entrant non routé. */
  routeStep?: number | null;
  /** Numéro de tentative; vaut 1 par défaut. */
  attemptNo?: number;
  /** Raison du fallback, ou null si aucune route de repli n’a été appliquée. */
  fallbackReason?: string | null;
}

/** Colonnes publiques explicitement sélectionnées pour chaque lecture. */
const EXCHANGE_COLUMNS = `
  e.id::text AS id,
  e.connection_id AS "connectionId",
  c.code AS "connectionCode",
  c.environment::text AS "connectionEnvironment",
  c.provider_id AS "providerId",
  p.code AS "providerCode",
  e.direction::text AS direction,
  left(e.operation, 160) AS operation,
  e.correlation_id AS "correlationId",
  left(e.related_object_type, 120) AS "relatedObjectType",
  e.related_object_id AS "relatedObjectId",
  e.capability_code AS "capabilityCode",
  e.route_step AS "routeStep",
  e.attempt_no AS "attemptNo",
  e.http_status AS "httpStatus",
  left(e.error_code, 120) AS "errorCode",
  e.duration_ms AS "durationMs",
  to_char(e.occurred_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "occurredAt"
`;

/** Jointures communes vers les données publiques des parents. */
const EXCHANGE_FROM = `
  FROM integration_exchanges e
  LEFT JOIN integration_connections c ON c.id = e.connection_id
  LEFT JOIN integration_providers p ON p.id = c.provider_id
`;

/** Forme validée du curseur keyset composite date/identifiant. */
const exchangeCursorSchema = z
  .object({
    occurredAt: z.iso.datetime({ offset: true }),
    id: z
      .string()
      .regex(/^[1-9]\d{0,18}$/)
      .refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  })
  .strict();

/** Schéma d’écriture interne, aligné sur les contraintes de la table. */
const createExchangeSchema = z
  .object({
    connectionId: z.uuid().nullable(),
    direction: z.enum(['outbound', 'inbound']),
    operation: z.string().trim().min(1).max(160),
    correlationId: z.uuid(),
    relatedObject: z
      .object({
        type: z.string().trim().min(1).max(120),
        id: z.uuid(),
      })
      .strict()
      .optional(),
    requestMeta: z.record(z.string(), z.unknown()).optional(),
    responseMeta: z.record(z.string(), z.unknown()).optional(),
    httpStatus: z.number().int().min(100).max(599).nullable().optional(),
    errorCode: z.string().trim().min(1).max(120).nullable().optional(),
    durationMs: z.number().int().min(0).nullable().optional(),
    capabilityCode: z
      .string()
      .regex(/^[a-z]+(\.[a-z_]+)+$/)
      .nullable()
      .optional(),
    routeStep: z.number().int().min(1).nullable().optional(),
    attemptNo: z.number().int().min(1).default(1),
    fallbackReason: z.string().trim().min(1).nullable().optional(),
  })
  .strict();

/** Adaptateur de persistance en lecture seule du journal des échanges. */
@Injectable()
export class ExchangesRepository extends SqlRepository {
  /**
   * Injecte le runner partagé qui applique le contexte d’accès PostgreSQL.
   *
   * @param runner Exécuteur transactionnel utilisé par les dépôts applicatifs.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Ajoute un échange append-only depuis un service serveur.
   *
   * L’écriture système est volontaire : les appels sortants et les webhooks
   * sont produits par le serveur et ne disposent pas d’une session utilisateur.
   * Les champs sont néanmoins validés et sélectionnés explicitement avant
   * l’insertion. Le corps brut et les secrets n’appartiennent pas à ce contrat.
   *
   * @param input Données d’audit minimisées et validées.
   * @returns Identifiant bigint de l’échange sous forme de chaîne.
   * @throws ZodError si une valeur ne respecte pas le contrat SQL.
   * @throws ServiceUnavailableException si la base ne retourne pas l’identifiant créé.
   */
  async create(input: CreateExchangeInput): Promise<string> {
    const value = createExchangeSchema.parse(input);
    const row = await this.queryOneAsSystem<{ id: string }>(
      `INSERT INTO integration_exchanges (
         connection_id, direction, operation, correlation_id,
         related_object_type, related_object_id, request_meta, response_meta,
         http_status, error_code, duration_ms, capability_code,
         route_step, attempt_no, fallback_reason
       ) VALUES (
         $1::uuid, $2::exchange_direction, $3, $4::uuid,
         $5, $6::uuid, $7::jsonb, $8::jsonb,
         $9, $10, $11, $12, $13, $14, $15
       )
       RETURNING id::text AS id`,
      [
        value.connectionId,
        value.direction,
        value.operation,
        value.correlationId,
        value.relatedObject?.type ?? null,
        value.relatedObject?.id ?? null,
        JSON.stringify(value.requestMeta ?? {}),
        JSON.stringify(value.responseMeta ?? {}),
        value.httpStatus ?? null,
        value.errorCode ?? null,
        value.durationMs ?? null,
        value.capabilityCode ?? null,
        value.routeStep ?? null,
        value.attemptNo,
        value.fallbackReason ?? null,
      ],
    );
    if (!row) {
      throw new ServiceUnavailableException(
        'L’échange d’intégration n’a pas pu être journalisé.',
      );
    }
    return row.id;
  }

  /**
   * Recherche un échange par son identifiant bigint décimal.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id Identifiant bigint validé et conservé sous forme de chaîne.
   * @returns Projection expurgée, ou null si l’échange n’existe pas.
   */
  findById(ctx: TenantContext, id: string): Promise<ExchangeRecord | null> {
    return this.queryOne<ExchangeRecord>(
      ctx,
      `SELECT ${EXCHANGE_COLUMNS}
         ${EXCHANGE_FROM}
        WHERE e.id = $1::bigint`,
      [id],
    );
  }

  /**
   * Recherche un échange sous une connexion donnée, sans ignorer son parent.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @param id Identifiant bigint de l’échange.
   * @returns Projection si les deux identifiants concordent, sinon null.
   */
  findForConnection(
    ctx: TenantContext,
    connectionId: string,
    id: string,
  ): Promise<ExchangeRecord | null> {
    return this.queryOne<ExchangeRecord>(
      ctx,
      `SELECT ${EXCHANGE_COLUMNS}
         ${EXCHANGE_FROM}
        WHERE e.connection_id = $1::uuid
          AND e.id = $2::bigint`,
      [connectionId, id],
    );
  }

  /**
   * Vérifie qu’une connexion existe avant de retourner sa liste d’échanges.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @returns `true` si la connexion parente est présente.
   */
  async connectionExists(
    ctx: TenantContext,
    connectionId: string,
  ): Promise<boolean> {
    const row = await this.queryOne<{ id: string }>(
      ctx,
      'SELECT id FROM integration_connections WHERE id = $1::uuid',
      [connectionId],
    );
    return row !== null;
  }

  /**
   * Liste transversalement le journal avec filtres exacts et pagination stable.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param query Filtres et taille de page validés par Zod.
   * @returns Page publique du journal et curseur éventuel.
   * @throws BadRequestException si le curseur est mal formé.
   */
  list(ctx: TenantContext, query: ListExchangesQuery): Promise<ExchangesPage> {
    return this.listPage(ctx, query);
  }

  /**
   * Liste les échanges d’une connexion parent avec les mêmes filtres de page.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @param query Filtres de page sans sélecteur de connexion client.
   * @returns Page limitée au parent demandé.
   * @throws BadRequestException si le curseur est mal formé.
   */
  listForConnection(
    ctx: TenantContext,
    connectionId: string,
    query: ListConnectionExchangesQuery,
  ): Promise<ExchangesPage> {
    return this.listPage(ctx, { ...query, connectionId });
  }

  /**
   * Compose les clauses de recherche et exécute une page keyset bornée.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param query Filtres normalisés; la connexion peut être imposée par le chemin.
   * @returns Au plus `limit` lignes, avec un curseur si une ligne supplémentaire existe.
   */
  private async listPage(
    ctx: TenantContext,
    query: ListExchangesQuery,
  ): Promise<ExchangesPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.connectionId) {
      filters.push(`e.connection_id = ${addParam(query.connectionId)}::uuid`);
    }
    if (query.direction) {
      filters.push(
        `e.direction = ${addParam(query.direction)}::exchange_direction`,
      );
    }
    if (query.operation) {
      filters.push(`e.operation = ${addParam(query.operation)}`);
    }
    if (query.correlationId) {
      filters.push(`e.correlation_id = ${addParam(query.correlationId)}::uuid`);
    }
    if (query.relatedObjectType) {
      filters.push(
        `e.related_object_type = ${addParam(query.relatedObjectType)}`,
      );
    }
    if (query.relatedObjectId) {
      filters.push(
        `e.related_object_id = ${addParam(query.relatedObjectId)}::uuid`,
      );
    }
    if (query.capabilityCode) {
      filters.push(`e.capability_code = ${addParam(query.capabilityCode)}`);
    }
    if (query.errorCode) {
      filters.push(`e.error_code = ${addParam(query.errorCode)}`);
    }
    if (query.httpStatus !== undefined) {
      filters.push(`e.http_status = ${addParam(query.httpStatus)}`);
    }
    if (query.from) {
      filters.push(`e.occurred_at >= ${addParam(query.from)}::timestamptz`);
    }
    if (query.to) {
      filters.push(`e.occurred_at <= ${addParam(query.to)}::timestamptz`);
    }

    if (query.cursor) {
      const cursor = decodeExchangeCursor(query.cursor);
      const occurredAtParam = addParam(cursor.occurredAt);
      const idParam = addParam(cursor.id);
      filters.push(
        `(e.occurred_at, e.id) < (${occurredAtParam}::timestamptz, ${idParam}::bigint)`,
      );
    }

    params.push(query.limit + 1);
    const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await this.query<ExchangeRecord>(
      ctx,
      `SELECT ${EXCHANGE_COLUMNS}
         ${EXCHANGE_FROM}
         ${where}
        ORDER BY e.occurred_at DESC, e.id DESC
        LIMIT $${params.length}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor: hasMore && last ? encodeExchangeCursor(last) : null,
    };
  }
}

/**
 * Encode les deux colonnes de tri pour reprendre une page sans saut ni doublon.
 *
 * @param row Dernier échange retourné par la page courante.
 * @returns Curseur base64url opaque utilisable dans une URL.
 */
function encodeExchangeCursor(row: ExchangeRecord): string {
  return Buffer.from(
    JSON.stringify({ occurredAt: row.occurredAt, id: row.id }),
    'utf8',
  ).toString('base64url');
}

/**
 * Décode et valide le curseur avant de l’utiliser dans une requête SQL.
 *
 * @param cursor Jeton de continuation fourni par le client.
 * @returns Date UTC et identifiant bigint de la borne exclusive.
 * @throws BadRequestException si le jeton ou sa charge est invalide.
 */
function decodeExchangeCursor(
  cursor: string,
): z.infer<typeof exchangeCursorSchema> {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('encoding');
    const payload: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    return exchangeCursorSchema.parse(payload);
  } catch {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne correspond pas à un échange valide.',
      code: 'integrations.exchange_cursor_invalid',
    });
  }
}
