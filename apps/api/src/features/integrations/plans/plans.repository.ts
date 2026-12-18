/**
 * Dépôt SQL des plans d’intégration détenus par la plateforme.
 *
 * Chaque requête transmet le contexte RLS authentifié, sélectionne des
 * colonnes explicites et lie ses paramètres. Les clés étrangères restent
 * l’autorité pour empêcher la suppression de plans souscrits.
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
import { isPgError } from '../../../database/pg-errors';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { CreatePlanDto, ListPlansQuery, UpdatePlanDto } from './plans.dto';

/** Projection explicite des colonnes de plan exposées par l’API. */
export interface PlanRow {
  /** Clé primaire du plan. */
  id: string;
  /** UUID du fournisseur parent. */
  providerId: string;
  /** Code stable unique chez le fournisseur. */
  code: string;
  /** Nom lisible du plan. */
  name: string;
  /** Description facultative du plan. */
  description: string | null;
  /** Montant numérique exact représenté sous forme décimale textuelle. */
  priceAmount: string;
  /** Code devise ISO 4217. */
  priceCurrency: string;
  /** Périodicité de facturation. */
  billingInterval: CreatePlanDto['billingInterval'];
  /** Durée d’essai en jours. */
  trialDays: number;
  /** Codes des types de capacité inclus dans le plan. */
  includedCapabilities: string[];
  /** Indique si le plan peut être choisi. */
  isActive: boolean;
  /** Ordre d’affichage chez le fournisseur. */
  sortOrder: number;
  /** Horodatage UTC de création utilisé par la pagination keyset. */
  createdAt: string;
}

/** Page renvoyée par le dépôt de plans. */
export interface PlanPage {
  /** Lignes triées par `(created_at, id)` décroissant. */
  rows: PlanRow[];
  /** Curseur opaque de la page suivante, ou `null` en fin de liste. */
  nextCursor: string | null;
}

/** Projection SQL autorisée, partagée par les lectures et `RETURNING`. */
const PLAN_COLUMNS = `
  id,
  provider_id AS "providerId",
  code,
  name,
  description,
  price_amount::text AS "priceAmount",
  price_currency AS "priceCurrency",
  billing_interval AS "billingInterval",
  trial_days AS "trialDays",
  included_capabilities AS "includedCapabilities",
  is_active AS "isActive",
  sort_order AS "sortOrder",
  to_char(
    created_at AT TIME ZONE 'UTC',
    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'
  ) AS "createdAt"
`;

/** Associe les champs modifiables à une liste fixe de colonnes SQL. */
const UPDATE_COLUMNS: Record<keyof UpdatePlanDto, string> = {
  code: 'code',
  name: 'name',
  description: 'description',
  priceAmount: 'price_amount',
  priceCurrency: 'price_currency',
  billingInterval: 'billing_interval',
  trialDays: 'trial_days',
  includedCapabilities: 'included_capabilities',
  isActive: 'is_active',
  sortOrder: 'sort_order',
};

/** Adaptateur de persistance du catalogue de plans de la plateforme. */
@Injectable()
export class PlansRepository extends SqlRepository {
  /**
   * @param runner Exécuteur transactionnel partagé appliquant la RLS.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Vérifie l’existence du fournisseur parent sans exposer ses données.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param providerId UUID du fournisseur parent.
   * @returns `true` si la ligne du fournisseur existe.
   */
  async providerExists(
    ctx: TenantContext,
    providerId: string,
  ): Promise<boolean> {
    return (
      (await this.queryOne<{ id: string }>(
        ctx,
        'SELECT id FROM integration_providers WHERE id = $1',
        [providerId],
      )) !== null
    );
  }

  /**
   * Vérifie que le code devise existe dans le référentiel partagé.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param currencyCode Code devise ISO 4217.
   * @returns `true` si cette devise constitue une référence valide en base.
   */
  async currencyExists(
    ctx: TenantContext,
    currencyCode: string,
  ): Promise<boolean> {
    return (
      (await this.queryOne<{ code: string }>(
        ctx,
        'SELECT code FROM currencies WHERE code = $1',
        [currencyCode],
      )) !== null
    );
  }

  /**
   * Vérifie que chaque code de capacité inclus appartient au catalogue partagé.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param codes Codes de capacité uniques issus de la requête validée.
   * @returns `true` si tous les codes existent; une liste vide est valide.
   */
  async capabilityCodesExist(
    ctx: TenantContext,
    codes: readonly string[],
  ): Promise<boolean> {
    if (codes.length === 0) return true;
    const rows = await this.query<{ code: string }>(
      ctx,
      `SELECT code
         FROM integration_capability_types
        WHERE code = ANY($1::text[])`,
      [codes],
    );
    return rows.length === codes.length;
  }

  /**
   * Charge un plan uniquement s’il appartient au fournisseur indiqué dans l’URL.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan.
   * @returns Projection du plan, ou `null` si un identifiant ne correspond pas.
   */
  findForProvider(
    ctx: TenantContext,
    providerId: string,
    planId: string,
  ): Promise<PlanRow | null> {
    return this.queryOne<PlanRow>(
      ctx,
      `SELECT ${PLAN_COLUMNS}
         FROM integration_plans
        WHERE provider_id = $1 AND id = $2`,
      [providerId, planId],
    );
  }

  /**
   * Liste les plans avec filtre facultatif par fournisseur et pagination keyset stable.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param query Filtres et paramètres de pagination validés.
   * @returns Au plus `limit` projections et un éventuel curseur suivant.
   */
  async list(ctx: TenantContext, query: ListPlansQuery): Promise<PlanPage> {
    const filters: string[] = [];
    const params: unknown[] = [];

    if (query.providerId) {
      params.push(query.providerId);
      filters.push(`provider_id = $${params.length}`);
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      filters.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    params.push(query.limit + 1);
    const whereSql = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const rows = await this.query<PlanRow>(
      ctx,
      `SELECT ${PLAN_COLUMNS}
         FROM integration_plans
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
   * Insère un plan du fournisseur et ne retourne que les colonnes publiques autorisées.
   *
   * @param ctx Contexte de requête authentifié transmis à la RLS.
   * @param providerId UUID du fournisseur parent issu de la route.
   * @param dto Champs du plan validés.
   * @returns Projection du plan enregistré.
   * @throws ConflictException si le code existe déjà chez ce fournisseur.
   */
  async create(
    ctx: TenantContext,
    providerId: string,
    dto: CreatePlanDto,
  ): Promise<PlanRow> {
    try {
      const row = await this.queryOne<PlanRow>(
        ctx,
        `INSERT INTO integration_plans (
           provider_id, code, name, description, price_amount, price_currency,
           billing_interval, trial_days, included_capabilities, is_active, sort_order
         ) VALUES (
           $1, $2, $3, $4, $5::numeric, $6, $7, $8, $9, $10, $11
         )
         RETURNING ${PLAN_COLUMNS}`,
        [
          providerId,
          dto.code,
          dto.name,
          dto.description ?? null,
          dto.priceAmount,
          dto.priceCurrency,
          dto.billingInterval,
          dto.trialDays,
          dto.includedCapabilities,
          dto.isActive,
          dto.sortOrder,
        ],
      );
      if (!row) throw new Error('Plan insert did not return a row');
      return row;
    } catch (error) {
      if (isPgError(error) && error.code === '23505') {
        throw this.duplicateCodeConflict();
      }
      if (isPgError(error) && error.code === '23503') {
        throw this.invalidReference();
      }
      throw error;
    }
  }

  /**
   * Ne modifie que les champs autorisés d’un plan sous son fournisseur parent.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan.
   * @param dto Patch non vide validé.
   * @returns Projection modifiée, ou `null` si le plan a disparu.
   */
  async update(
    ctx: TenantContext,
    providerId: string,
    planId: string,
    dto: UpdatePlanDto,
  ): Promise<PlanRow | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(dto)) {
      if (!isUpdatePlanField(key) || value === undefined) continue;
      values.push(value);
      const cast = key === 'priceAmount' ? '::numeric' : '';
      assignments.push(`${UPDATE_COLUMNS[key]} = $${values.length}${cast}`);
    }
    if (assignments.length === 0) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/empty-integration-plan-update',
        title: 'Modification vide',
        status: 400,
        detail: 'Au moins un champ plan doit être fourni.',
        code: 'integrations.plan_update_empty',
      });
    }

    values.push(providerId, planId);
    try {
      return await this.queryOne<PlanRow>(
        ctx,
        `UPDATE integration_plans
            SET ${assignments.join(', ')}
          WHERE provider_id = $${values.length - 1}
            AND id = $${values.length}
          RETURNING ${PLAN_COLUMNS}`,
        values,
      );
    } catch (error) {
      if (isPgError(error) && error.code === '23505') {
        throw this.duplicateCodeConflict();
      }
      if (isPgError(error) && error.code === '23503') {
        throw this.invalidReference();
      }
      throw error;
    }
  }

  /**
   * Supprime un plan uniquement lorsqu’aucune souscription ne le référence.
   *
   * @param ctx Contexte authentifié transmis à la RLS.
   * @param providerId UUID du fournisseur parent.
   * @param planId UUID du plan.
   * @returns `true` si une ligne a été supprimée, `false` si elle était absente.
   * @throws ConflictException avec un 409 explicite si une clé étrangère bloque la suppression.
   */
  async delete(
    ctx: TenantContext,
    providerId: string,
    planId: string,
  ): Promise<boolean> {
    try {
      return (
        (await this.execute(
          ctx,
          `DELETE FROM integration_plans
            WHERE provider_id = $1 AND id = $2`,
          [providerId, planId],
        )) > 0
      );
    } catch (error) {
      if (isPgError(error) && error.code === '23503') {
        throw new ConflictException({
          type: 'https://guc.cm/errors/integration-plan-in-use',
          title: 'Plan encore utilisé',
          status: 409,
          detail:
            'Ce plan ne peut pas être supprimé tant que des souscriptions le référencent.',
          code: 'integrations.plan_in_use',
        });
      }
      throw error;
    }
  }

  /** Erreur client sûre pour une clé étrangère de fournisseur ou devise invalide. */
  private invalidReference(): BadRequestException {
    return new BadRequestException({
      type: 'https://guc.cm/errors/integration-plan-reference-invalid',
      title: 'Référence de plan invalide',
      status: 400,
      detail:
        'Le fournisseur ou la devise indiqué ne correspond pas à une référence valide.',
      code: 'integrations.plan_reference_invalid',
    });
  }

  /** Conflit client sûr pour un code de plan déjà utilisé chez ce fournisseur. */
  private duplicateCodeConflict(): ConflictException {
    return new ConflictException({
      type: 'https://guc.cm/errors/integration-plan-code-conflict',
      title: 'Code de plan déjà utilisé',
      status: 409,
      detail: 'Un plan de ce fournisseur utilise déjà ce code.',
      code: 'integrations.plan_code_conflict',
    });
  }
}

/** Garde de type pour la liste fixe des champs modifiables par la requête SQL. */
function isUpdatePlanField(key: string): key is keyof UpdatePlanDto {
  return Object.hasOwn(UPDATE_COLUMNS, key);
}
