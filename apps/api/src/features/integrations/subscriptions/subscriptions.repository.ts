/**
 * Dépôt SQL des souscriptions d’intégration.
 *
 * Les lectures organisationnelles imposent le propriétaire à partir du
 * contexte de session; les lectures plateforme utilisent une politique RLS
 * dédiée. Les projections sont explicites et s’appuient sur les snapshots
 * tarifaires persistés, sans exposer de secret ni de référence Vault.
 */
import { BadRequestException, Injectable } from '@nestjs/common';
import { z } from 'zod';

import { decodeCursor, encodeCursor } from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListOrganizationSubscriptionsQuery,
  ListPlatformSubscriptionsQuery,
} from './subscriptions.dto';

/** États exposés par le cycle de vie persistant des souscriptions. */
export type IntegrationSubscriptionStatus =
  'pending' | 'trialing' | 'active' | 'suspended' | 'cancelled' | 'expired';

/** Projection explicite d’une souscription, de son fournisseur et de son plan. */
export interface IntegrationSubscriptionRow {
  /** UUID primaire de la souscription. */
  id: string;
  /** UUID de l’organisation propriétaire. */
  organizationId: string;
  /** UUID du fournisseur d’intégration. */
  providerId: string;
  /** Code stable du fournisseur d’intégration. */
  providerCode: string;
  /** Nom lisible du fournisseur. */
  providerName: string;
  /** UUID du plan souscrit. */
  planId: string;
  /** Code stable du plan souscrit. */
  planCode: string;
  /** Nom affiché du plan souscrit. */
  planName: string;
  /** Montant exact du plan sous forme de chaîne décimale. */
  priceAmount: string;
  /** Devise ISO 4217 associée au tarif. */
  priceCurrency: string;
  /** Périodicité de facturation du plan. */
  billingInterval: 'one_time' | 'monthly' | 'annual' | 'usage';
  /** Codes des capacités comprises dans le plan. */
  includedCapabilities: string[];
  /** État actuel de la souscription. */
  status: IntegrationSubscriptionStatus;
  /** Date de demande de souscription en UTC. */
  subscribedAt: string;
  /** Date d’activation, ou null avant activation. */
  activatedAt: string | null;
  /** Date de fin d’essai, ou null si sans objet. */
  trialEndsAt: string | null;
  /** Date de fin de période, ou null si sans échéance. */
  currentPeriodEnd: string | null;
  /** Date d’annulation, ou null si la souscription est conservée. */
  cancelledAt: string | null;
  /** Date de création en UTC, utilisée pour la pagination keyset. */
  createdAt: string;
}

/** Page du dépôt avant conversion en enveloppe HTTP par le service. */
export interface IntegrationSubscriptionPage {
  /** Souscriptions de la page courante. */
  rows: IntegrationSubscriptionRow[];
  /** Curseur de continuation opaque, ou null en fin de liste. */
  nextCursor: string | null;
}

/** Projection SQL publique; secrets, références Vault et métadonnées internes sont exclues. */
const SUBSCRIPTION_COLUMNS = `
  s.id,
  s.organization_id AS "organizationId",
  p.id AS "providerId",
  p.code AS "providerCode",
  p.name AS "providerName",
  pl.id AS "planId",
  pl.code AS "planCode",
  pl.name AS "planName",
  s.price_amount_snapshot::text AS "priceAmount",
  s.price_currency_snapshot AS "priceCurrency",
  s.billing_interval_snapshot AS "billingInterval",
  pl.included_capabilities AS "includedCapabilities",
  s.status,
  to_char(s.subscribed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "subscribedAt",
  to_char(s.activated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "activatedAt",
  to_char(s.trial_ends_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "trialEndsAt",
  to_char(s.current_period_end AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "currentPeriodEnd",
  to_char(s.cancelled_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "cancelledAt",
  to_char(s.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "createdAt"
`;

/** Jointures parentales déterministes; les clés étrangères garantissent les trois lignes. */
const SUBSCRIPTION_FROM = `
  FROM integration_subscriptions s
  JOIN integration_providers p ON p.id = s.provider_id
  JOIN integration_plans pl ON pl.id = s.plan_id
`;

/** Schéma de validation des identifiants transportés dans un curseur. */
const cursorIdSchema = z.uuid();

/** Adaptateur SQL des listes et détails de souscriptions en lecture seule. */
@Injectable()
export class IntegrationSubscriptionsRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel partagé appliquant la RLS.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Liste les seules souscriptions du propriétaire établi par le service.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID de l’organisation issu de la session.
   * @param query Filtres et paramètres de pagination validés.
   * @returns Page keyset des souscriptions du tenant.
   */
  listOrganization(
    ctx: TenantContext,
    organizationId: string,
    query: ListOrganizationSubscriptionsQuery,
  ): Promise<IntegrationSubscriptionPage> {
    return this.list(ctx, query, organizationId);
  }

  /**
   * Liste les souscriptions visibles par un administrateur plateforme.
   *
   * @param ctx Contexte authentifié de la plateforme.
   * @param query Filtres, dont l’organisation facultative, et pagination.
   * @returns Page keyset des souscriptions plateforme.
   */
  listPlatform(
    ctx: TenantContext,
    query: ListPlatformSubscriptionsQuery,
  ): Promise<IntegrationSubscriptionPage> {
    return this.list(ctx, query, query.organizationId);
  }

  /**
   * Charge une souscription appartenant à l’organisation spécifiée.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param organizationId UUID de l’organisation issu de la session.
   * @param id UUID de la souscription demandée.
   * @returns Projection trouvée, ou null si elle est absente ou hors tenant.
   */
  findOrganizationById(
    ctx: TenantContext,
    organizationId: string,
    id: string,
  ): Promise<IntegrationSubscriptionRow | null> {
    return this.queryOne<IntegrationSubscriptionRow>(
      ctx,
      `SELECT ${SUBSCRIPTION_COLUMNS}
         ${SUBSCRIPTION_FROM}
        WHERE s.organization_id = $1
          AND s.id = $2`,
      [organizationId, id],
    );
  }

  /**
   * Charge une souscription par UUID dans la portée autorisée par la RLS plateforme.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param id UUID de la souscription demandée.
   * @returns Projection trouvée, ou null si elle est absente ou non visible.
   */
  findPlatformById(
    ctx: TenantContext,
    id: string,
  ): Promise<IntegrationSubscriptionRow | null> {
    return this.queryOne<IntegrationSubscriptionRow>(
      ctx,
      `SELECT ${SUBSCRIPTION_COLUMNS}
         ${SUBSCRIPTION_FROM}
        WHERE s.id = $1`,
      [id],
    );
  }

  /**
   * Construit une liste paginée en imposant les filtres de portée avant
   * d’appliquer les filtres facultatifs et le curseur.
   */
  private async list(
    ctx: TenantContext,
    query: ListOrganizationSubscriptionsQuery | ListPlatformSubscriptionsQuery,
    organizationId: string | undefined,
  ): Promise<IntegrationSubscriptionPage> {
    const filters: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (organizationId) {
      filters.push(`s.organization_id = ${addParam(organizationId)}::uuid`);
    }
    if (query.providerId) {
      filters.push(`s.provider_id = ${addParam(query.providerId)}::uuid`);
    }
    if (query.status) {
      filters.push(`s.status = ${addParam(query.status)}`);
    }

    const cursor = query.cursor ? decodeSubscriptionCursor(query.cursor) : null;
    if (cursor) {
      const createdAtParam = addParam(cursor.createdAt);
      const idParam = addParam(cursor.id);
      filters.push(
        `(s.created_at, s.id) < (${createdAtParam}::timestamptz, ${idParam}::uuid)`,
      );
    }

    params.push(query.limit + 1);
    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await this.query<IntegrationSubscriptionRow>(
      ctx,
      `SELECT ${SUBSCRIPTION_COLUMNS}
         ${SUBSCRIPTION_FROM}
         ${whereSql}
        ORDER BY s.created_at DESC, s.id DESC
        LIMIT $${params.length}`,
      params,
    );

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const lastRow = pageRows.at(-1);
    return {
      rows: pageRows,
      nextCursor:
        hasMore && lastRow
          ? encodeCursor({ createdAt: lastRow.createdAt, id: lastRow.id })
          : null,
    };
  }
}

/**
 * Décode puis valide le curseur keyset d’une souscription avant tout accès SQL.
 *
 * @param cursor Curseur opaque envoyé par le client.
 * @returns Date de création et UUID de la dernière ligne de la page précédente.
 * @throws BadRequestException si le curseur ou l’une de ses valeurs est invalide.
 */
function decodeSubscriptionCursor(cursor: string): {
  createdAt: string;
  id: string;
} {
  const decoded = decodeCursor(cursor);
  if (
    Number.isNaN(Date.parse(decoded.createdAt)) ||
    !cursorIdSchema.safeParse(decoded.id).success
  ) {
    throw new BadRequestException({
      type: 'https://guc.cm/errors/invalid-cursor',
      title: 'Curseur de pagination invalide',
      status: 400,
      detail: 'Le curseur ne contient pas une date et un UUID valides.',
    });
  }
  return decoded;
}
