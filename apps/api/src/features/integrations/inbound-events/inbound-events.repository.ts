/**
 * Dépôt SQL en lecture seule du journal des événements entrants.
 *
 * Les webhooks système sont seuls responsables de l’insertion. Le trigger
 * interdit la suppression et protège les champs immuables; cette ressource
 * d’administration ne modifie aucun résultat. La projection exclut toujours
 * `payload` et le contenu libre de `processing_error`.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { Buffer } from 'node:buffer';
import { z } from 'zod';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListConnectionInboundEventsQuery,
  ListInboundEventsQuery,
} from './inbound-events.dto';

/** Projection publique d’un événement, sans charge JSON ni erreur détaillée. */
export interface InboundEventRecord {
  /** Identifiant bigint décimal conservé sous forme de chaîne. */
  id: string;
  /** UUID de la connexion ayant reçu l’événement. */
  connectionId: string;
  /** Code public de la connexion. */
  connectionCode: string;
  /** Environnement déclaré pour la connexion. */
  connectionEnvironment: 'sandbox' | 'production';
  /** UUID du fournisseur parent, ou null. */
  providerId: string | null;
  /** Code public du fournisseur parent, ou null. */
  providerCode: string | null;
  /** Identifiant de déduplication émis par le fournisseur. */
  providerEventId: string;
  /** Type normalisé du webhook. */
  eventType: string;
  /** État de vérification de la signature. */
  signatureVerified: boolean;
  /** Date de réception UTC. */
  receivedAt: string;
  /** Date de traitement UTC, ou null si le traitement est en attente. */
  processedAt: string | null;
  /** État calculé sans exposer `processing_error`. */
  processingStatus: 'pending' | 'processed' | 'failed';
}

/** Page d’événements et curseur de continuation éventuel. */
export interface InboundEventsPage {
  /** Événements de la page ordonnée par réception et identifiant décroissants. */
  rows: InboundEventRecord[];
  /** Curseur opaque de la page suivante, ou null en fin de liste. */
  nextCursor: string | null;
}

/** Projection publique explicite des événements et de leurs parents. */
const INBOUND_EVENT_COLUMNS = `
  e.id::text AS id,
  e.connection_id AS "connectionId",
  c.code AS "connectionCode",
  c.environment::text AS "connectionEnvironment",
  c.provider_id AS "providerId",
  p.code AS "providerCode",
  left(e.provider_event_id, 255) AS "providerEventId",
  left(e.event_type, 160) AS "eventType",
  e.signature_verified AS "signatureVerified",
  to_char(e.received_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "receivedAt",
  to_char(e.processed_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "processedAt",
  CASE
    WHEN e.processing_error IS NOT NULL THEN 'failed'
    WHEN e.processed_at IS NOT NULL THEN 'processed'
    ELSE 'pending'
  END AS "processingStatus"
`;

/** Jointures communes vers les seuls attributs publics des parents. */
const INBOUND_EVENT_FROM = `
  FROM integration_inbound_events e
  JOIN integration_connections c ON c.id = e.connection_id
  LEFT JOIN integration_providers p ON p.id = c.provider_id
`;

/** Forme validée du curseur keyset composé d’une date et d’un bigint. */
const inboundEventCursorSchema = z
  .object({
    receivedAt: z.iso.datetime({ offset: true }),
    id: z
      .string()
      .regex(/^[1-9]\d{0,18}$/)
      .refine((value) => BigInt(value) <= 9_223_372_036_854_775_807n),
  })
  .strict();

/** Dépôt de consultation du journal append-only des événements entrants. */
@Injectable()
export class InboundEventsRepository extends SqlRepository {
  /**
   * Injecte le runner partagé qui applique le contexte d’accès PostgreSQL.
   *
   * @param runner Exécuteur transactionnel utilisé par les dépôts applicatifs.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Recherche un événement par son identifiant bigint décimal.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id Identifiant bigint validé et conservé sous forme de chaîne.
   * @returns Projection minimisée, ou null si l’événement est absent.
   */
  findById(ctx: TenantContext, id: string): Promise<InboundEventRecord | null> {
    return this.queryOne<InboundEventRecord>(
      ctx,
      `SELECT ${INBOUND_EVENT_COLUMNS}
         ${INBOUND_EVENT_FROM}
        WHERE e.id = $1::bigint`,
      [id],
    );
  }

  /**
   * Recherche un événement en conservant l’identifiant de connexion parent.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param connectionId UUID de connexion issu du chemin validé.
   * @param id Identifiant bigint de l’événement.
   * @returns Projection si les deux identifiants concordent, sinon null.
   */
  findForConnection(
    ctx: TenantContext,
    connectionId: string,
    id: string,
  ): Promise<InboundEventRecord | null> {
    return this.queryOne<InboundEventRecord>(
      ctx,
      `SELECT ${INBOUND_EVENT_COLUMNS}
         ${INBOUND_EVENT_FROM}
        WHERE e.connection_id = $1::uuid
          AND e.id = $2::bigint`,
      [connectionId, id],
    );
  }

  /**
   * Vérifie qu’une connexion existe avant de retourner son journal webhook.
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
   * Liste transversalement les événements avec filtres et pagination keyset.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param query Filtres et taille de page validés par Zod.
   * @returns Page publique et curseur opaque éventuel.
   * @throws BadRequestException si le curseur est mal formé.
   */
  list(
    ctx: TenantContext,
    query: ListInboundEventsQuery,
  ): Promise<InboundEventsPage> {
    return this.listPage(ctx, query);
  }

  /**
   * Liste les événements d’une connexion parent.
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
    query: ListConnectionInboundEventsQuery,
  ): Promise<InboundEventsPage> {
    return this.listPage(ctx, { ...query, connectionId });
  }

  /**
   * Compose les prédicats validés et lit au plus une page plus une ligne.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param query Filtres normalisés, y compris le parent éventuel.
   * @returns Page limitée et curseur de continuation éventuel.
   */
  private async listPage(
    ctx: TenantContext,
    query: ListInboundEventsQuery,
  ): Promise<InboundEventsPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.connectionId) {
      filters.push(`e.connection_id = ${addParam(query.connectionId)}::uuid`);
    }
    if (query.eventType) {
      filters.push(`e.event_type = ${addParam(query.eventType)}`);
    }
    if (query.signatureVerified !== undefined) {
      filters.push(
        `e.signature_verified = ${addParam(query.signatureVerified === 'true')}`,
      );
    }
    if (query.processingStatus === 'pending') {
      filters.push('e.processed_at IS NULL AND e.processing_error IS NULL');
    } else if (query.processingStatus === 'processed') {
      filters.push('e.processed_at IS NOT NULL AND e.processing_error IS NULL');
    } else if (query.processingStatus === 'failed') {
      filters.push('e.processing_error IS NOT NULL');
    }
    if (query.from) {
      filters.push(`e.received_at >= ${addParam(query.from)}::timestamptz`);
    }
    if (query.to) {
      filters.push(`e.received_at <= ${addParam(query.to)}::timestamptz`);
    }
    if (query.cursor) {
      const cursor = decodeInboundEventCursor(query.cursor);
      const receivedAtParam = addParam(cursor.receivedAt);
      const idParam = addParam(cursor.id);
      filters.push(
        `(e.received_at, e.id) < (${receivedAtParam}::timestamptz, ${idParam}::bigint)`,
      );
    }

    params.push(query.limit + 1);
    const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await this.query<InboundEventRecord>(
      ctx,
      `SELECT ${INBOUND_EVENT_COLUMNS}
         ${INBOUND_EVENT_FROM}
         ${where}
        ORDER BY e.received_at DESC, e.id DESC
        LIMIT $${params.length}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const last = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor: hasMore && last ? encodeInboundEventCursor(last) : null,
    };
  }
}

/**
 * Encode les colonnes d’ordre pour poursuivre la lecture du journal.
 *
 * @param row Dernier événement renvoyé dans la page courante.
 * @returns Curseur opaque base64url.
 */
function encodeInboundEventCursor(row: InboundEventRecord): string {
  return Buffer.from(
    JSON.stringify({ receivedAt: row.receivedAt, id: row.id }),
    'utf8',
  ).toString('base64url');
}

/**
 * Décode et valide le curseur avant de construire les paramètres SQL.
 *
 * @param cursor Jeton de continuation fourni par le client.
 * @returns Date de réception et bigint de la borne exclusive.
 * @throws BadRequestException si le curseur ou sa charge est invalide.
 */
function decodeInboundEventCursor(
  cursor: string,
): z.infer<typeof inboundEventCursorSchema> {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error('encoding');
    const payload: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    return inboundEventCursorSchema.parse(payload);
  } catch {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne correspond pas à un événement entrant valide.',
      code: 'integrations.inbound_event_cursor_invalid',
    });
  }
}
