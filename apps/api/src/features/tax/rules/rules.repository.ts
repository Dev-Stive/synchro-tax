/**
 * Rôle : adaptateur SQL des règles fiscales et de leur projection vers le
 * catalogue des types d'obligations.
 *
 * Les règles sont globales et rattachées à un `tax_rule_sets`; aucun
 * identifiant d'organisation ni aucune donnée de tenant n'est persisté ici.
 * Toute écriture verrouille d'abord la ligne du jeu parent et n'est admise
 * qu'en statut `draft`. Ce verrou partagé avec le workflow de validation
 * empêche une modification concurrente pendant la publication.
 *
 * Toutes les valeurs métier sont paramétrées. Le tri paginé est stable sur
 * `(created_at DESC, id DESC)`; l'export complet par jeu est réservé au
 * workflow serveur de validation, pas à une route HTTP.
 *
 * Dépend de `SqlRepository`, du runner transactionnel et des contrats Zod
 * de `rules.dto.ts`.
 *
 * Ressources DB touchées : `tax_rules`, `tax_rule_sets`,
 * `tax_obligation_types`.
 * Migrations d'origine : `0005_tax_reference`, `0010_guards_views`,
 * `0013_cemac_multicountry`, `0047_tax_obligation_type_catalog`.
 */
import { Injectable, InternalServerErrorException } from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  TenantContext,
  TenantQuery,
} from '../../../database/tenant-context';
import type {
  CreateRuleDto,
  ListRulesQuery,
  TaxRuleCalculatorInput,
  UpdateRuleDto,
} from './rules.dto';
import type { TaxEngineCalculatorContext } from '../tax-engine.client';

/** Calculateur et exceptions persistés sur une règle. */
export interface RuleCalculatorRow {
  code: TaxRuleCalculatorInput['code'];
  config: Record<string, unknown>;
  standardRate: string | null;
  minimumAmount: string | null;
  minimumRate: string | null;
  minimumBase: string | null;
  atRate: string | null;
  reducedRate: string | null;
  reducedRateCondition: Record<string, unknown> | null;
  exemptionRules: Record<string, unknown> | null;
}

/** Projection camelCase d'une règle, complétée par sa référence d'obligation. */
export interface RuleRow {
  id: string;
  ruleSetId: string;
  obligationTypeId: string;
  obligationCode: string;
  obligationLabel: string;
  applicability: Record<string, unknown>;
  formula: Record<string, unknown>;
  calculator: RuleCalculatorRow | null;
  dueDateRule: Record<string, unknown>;
  createdAt: Date;
  cursorTimestamp?: string;
}

/** Colonnes explicitement sélectionnées pour les lectures publiques. */
const SELECT_COLUMNS = `
  r.id,
  r.rule_set_id AS "ruleSetId",
  r.obligation_type_id AS "obligationTypeId",
  ot.code AS "obligationCode",
  ot.label AS "obligationLabel",
  r.applicability,
  r.formula,
  CASE
    WHEN c.id IS NULL THEN NULL
    ELSE jsonb_build_object(
      'code', c.code,
      'config', c.config,
      'standardRate', r.standard_rate::text,
      'minimumAmount', r.minimum_amount::text,
      'minimumRate', r.minimum_rate::text,
      'minimumBase', r.minimum_base,
      'atRate', r.at_rate::text,
      'reducedRate', r.reduced_rate::text,
      'reducedRateCondition', r.reduced_rate_condition,
      'exemptionRules', r.exemption_rules
    )
  END AS calculator,
  r.due_date_rule AS "dueDateRule",
  r.created_at AS "createdAt",
  r.created_at::text AS "cursorTimestamp"`;

/**
 * Resolves the stored calculator first, then recovers only legacy formula
 * types whose calculator mapping is deterministic.
 */
const CALCULATOR_JOIN = `
  LEFT JOIN tax_calculators c
    ON c.id = r.calculator_id
    OR (
      r.calculator_id IS NULL
      AND c.code = CASE
        WHEN r.formula->>'type' = 'composite_social' THEN 'social_contribution'
        WHEN r.formula->>'type' = 'progressive'
          AND EXISTS (
            SELECT 1
              FROM jsonb_array_elements(
                CASE
                  WHEN jsonb_typeof(r.formula->'brackets') = 'array'
                    THEN r.formula->'brackets'
                  ELSE '[]'::jsonb
                END
              ) AS bracket(item)
             WHERE item ? 'fixed'
          )
          THEN 'progressive_with_fixed'
        WHEN r.formula->>'type' = 'progressive' THEN 'progressive_standard'
        ELSE NULL
      END
    )`;

/** Dépôt des règles et des lectures destinées au workflow de publication. */
@Injectable()
export class RulesRepository extends SqlRepository {
  /**
   * @param runner Runner PostgreSQL partagé, qui pose le contexte de session.
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Recherche une règle par identifiant avec les métadonnées de son obligation.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param id UUID de la règle.
   * @returns La projection complète ou `null`.
   */
  async findById(ctx: TenantContext, id: string): Promise<RuleRow | null> {
    return this.queryOne<RuleRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM tax_rules r
         JOIN tax_obligation_types ot ON ot.id = r.obligation_type_id
         ${CALCULATOR_JOIN}
        WHERE r.id = $1`,
      [id],
    );
  }

  /**
   * Recherche paginée des règles du catalogue.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param query Filtres Zod validés et pagination keyset.
   * @returns Les éléments visibles et le curseur éventuel de continuation.
   */
  async list(
    ctx: TenantContext,
    query: ListRulesQuery,
  ): Promise<{ rows: RuleRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.ruleSetId) {
      where.push(`r.rule_set_id = ${addParam(query.ruleSetId)}`);
    }
    if (query.obligationTypeId) {
      where.push(`r.obligation_type_id = ${addParam(query.obligationTypeId)}`);
    }
    if (query.countryCode) {
      where.push(`rs.country_code = ${addParam(query.countryCode)}`);
    }
    if (query.calculatorCode) {
      where.push(`c.code = ${addParam(query.calculatorCode)}`);
    }
    if (query.ruleSetStatus) {
      where.push(`rs.status = ${addParam(query.ruleSetStatus)}`);
    }
    if (query.q) {
      const escaped = query.q.replace(
        /[\\%_]/g,
        (character) => `\\${character}`,
      );
      const pattern = addParam(`%${escaped}%`);
      where.push(
        `(ot.code ILIKE ${pattern} ESCAPE '\\' OR ot.label ILIKE ${pattern} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(
        cursorClause.where.replace('(created_at, id)', '(r.created_at, r.id)'),
      );
      params.push(...cursorClause.params);
    }

    params.push(query.limit + 1);
    const rows = await this.query<RuleRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM tax_rules r
         JOIN tax_rule_sets rs ON rs.id = r.rule_set_id
         JOIN tax_obligation_types ot ON ot.id = r.obligation_type_id
         ${CALCULATOR_JOIN}
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY r.created_at DESC, r.id DESC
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
          ? encodeCursor({
              createdAt: last.cursorTimestamp ?? last.createdAt,
              id: last.id,
            })
          : null,
    };
  }

  /**
   * Insère une règle après verrouillage et contrôle du jeu parent.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param input Données validées de la règle.
   * @returns La règle insérée, ou `null` si le jeu parent est absent ou n'est
   *   plus un brouillon.
   */
  async create(
    ctx: TenantContext,
    input: CreateRuleDto,
  ): Promise<RuleRow | null> {
    return this.withTenant(ctx, async (q) => {
      const parent = await this.lockDraftRuleSet(q, input.ruleSetId);
      if (!parent) return null;
      const calculatorId = input.calculator
        ? await this.findCalculatorId(q, input.calculator.code)
        : null;

      const inserted = await q.query<{ id: string }>(
        `INSERT INTO tax_rules
           (rule_set_id, obligation_type_id, applicability, formula, due_date_rule,
              calculator_id, standard_rate, minimum_amount, minimum_rate, minimum_base, at_rate,
            reduced_rate, reduced_rate_condition, exemption_rules)
           VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::jsonb)
         RETURNING id`,
        [
          input.ruleSetId,
          input.obligationTypeId,
          JSON.stringify(input.applicability),
          JSON.stringify(input.formula),
          JSON.stringify(input.dueDateRule),
          calculatorId,
          input.calculator?.standardRate ?? null,
          input.calculator?.minimumAmount ?? null,
          input.calculator?.minimumRate ?? null,
          input.calculator?.minimumBase ?? null,
          input.calculator?.atRate ?? null,
          input.calculator?.reducedRate ?? null,
          input.calculator?.reducedRateCondition
            ? JSON.stringify(input.calculator.reducedRateCondition)
            : null,
          input.calculator?.exemptionRules
            ? JSON.stringify(input.calculator.exemptionRules)
            : null,
        ],
      );
      const id = inserted.rows[0]?.id;
      return id ? this.findByIdInTransaction(q, id) : null;
    });
  }

  /**
   * Modifie les expressions d'une règle, uniquement tant que son jeu est en
   * brouillon.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param id UUID de la règle.
   * @param input Champs modifiables déjà validés.
   * @returns La projection mise à jour ou `null` si la règle n'est pas
   *   modifiable (absente ou jeu non brouillon).
   */
  async update(
    ctx: TenantContext,
    id: string,
    input: UpdateRuleDto,
  ): Promise<RuleRow | null> {
    return this.withTenant(ctx, async (q) => {
      if (!(await this.lockRuleParent(q, id))) return null;

      const assignments: string[] = [];
      const params: unknown[] = [];
      const addJson = (column: string, value: Record<string, unknown>) => {
        params.push(JSON.stringify(value));
        assignments.push(`${column} = $${params.length}::jsonb`);
      };
      if (input.applicability !== undefined) {
        addJson('applicability', input.applicability);
      }
      if (input.formula !== undefined) addJson('formula', input.formula);
      if (input.dueDateRule !== undefined) {
        addJson('due_date_rule', input.dueDateRule);
      }
      if (input.calculator !== undefined) {
        await this.addCalculatorUpdate(
          q,
          assignments,
          params,
          input.calculator,
        );
      }
      params.push(id);
      const updated = await q.query<{ id: string }>(
        `UPDATE tax_rules
            SET ${assignments.join(', ')}
          WHERE id = $${params.length}
          RETURNING id`,
        params,
      );
      const updatedId = updated.rows[0]?.id;
      return updatedId ? this.findByIdInTransaction(q, updatedId) : null;
    });
  }

  /**
   * Supprime une règle en brouillon. Le verrou parent sérialise la suppression
   * face à une soumission ou une publication concurrente.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param id UUID de la règle.
   * @returns `true` si supprimée; `false` si absente ou verrouillée.
   */
  async delete(ctx: TenantContext, id: string): Promise<boolean> {
    return this.withTenant(ctx, async (q) => {
      if (!(await this.lockRuleParent(q, id))) return false;
      const result = await q.query('DELETE FROM tax_rules WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    });
  }

  /**
   * Charge toutes les règles d'un jeu pour exécuter ses cas de test. Cette
   * lecture non paginée n'est appelée que par le workflow plateforme.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param ruleSetId UUID du jeu en validation.
   * @returns Règles ordonnées par identifiant, indépendamment de la pagination
   *   HTTP.
   */
  async listForRuleSet(
    ctx: TenantContext,
    ruleSetId: string,
  ): Promise<RuleRow[]> {
    return this.query<RuleRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM tax_rules r
         JOIN tax_obligation_types ot ON ot.id = r.obligation_type_id
         LEFT JOIN tax_calculators c ON c.id = r.calculator_id
        WHERE r.rule_set_id = $1
        ORDER BY r.id`,
      [ruleSetId],
    );
  }

  /** Verrouille le parent et retourne vrai uniquement pour un brouillon. */
  private async lockDraftRuleSet(
    q: TenantQuery,
    ruleSetId: string,
  ): Promise<boolean> {
    const result = await q.query<{ status: string }>(
      'SELECT status FROM tax_rule_sets WHERE id = $1 FOR UPDATE',
      [ruleSetId],
    );
    return result.rows[0]?.status === 'draft';
  }

  /** Verrouille le parent d'une règle existante et exige le statut brouillon. */
  private async lockRuleParent(q: TenantQuery, id: string): Promise<boolean> {
    const result = await q.query<{ status: string }>(
      `SELECT s.status
         FROM tax_rules r
         JOIN tax_rule_sets s ON s.id = r.rule_set_id
        WHERE r.id = $1
        FOR UPDATE OF s`,
      [id],
    );
    return result.rows[0]?.status === 'draft';
  }

  /** Lit la ligne insérée dans la transaction déjà ouverte. */
  private async findByIdInTransaction(
    q: TenantQuery,
    id: string,
  ): Promise<RuleRow | null> {
    const result = await q.query<RuleRow>(
      `SELECT ${SELECT_COLUMNS}
         FROM tax_rules r
         JOIN tax_obligation_types ot ON ot.id = r.obligation_type_id
         ${CALCULATOR_JOIN}
        WHERE r.id = $1`,
      [id],
    );
    return result.rows[0] ?? null;
  }

  /**
   * Builds the exact calculator payload expected by tax-engine and loads the
   * CNPS sector table only for the Cameroon social-contribution rule.
   *
   * @param ctx Authenticated database context.
   * @param rule Rule projection containing persisted calculator settings.
   * @param countryCode Country of the containing rule set.
   * @returns `undefined` for legacy rules without a calculator assignment.
   */
  async getTaxEngineCalculatorContext(
    ctx: TenantContext,
    rule: RuleRow,
    countryCode: string,
  ): Promise<TaxEngineCalculatorContext | undefined> {
    if (!rule.calculator) return undefined;
    const sectorRiskGroups: TaxEngineCalculatorContext['sectorRiskGroups'] = {};
    if (
      rule.calculator.code === 'social_contribution' &&
      countryCode === 'CM'
    ) {
      const sectors = await this.query<{
        sectorCode: string;
        riskGroup: 'A' | 'B' | 'C';
        atRate: string;
      }>(
        ctx,
        `SELECT sector_code AS "sectorCode",
                risk_group AS "riskGroup",
                at_rate::text AS "atRate"
           FROM cnps_sector_risk_groups
          WHERE country_code = $1
          ORDER BY sector_code`,
        [countryCode],
      );
      for (const sector of sectors) {
        sectorRiskGroups[sector.sectorCode] = {
          riskGroup: sector.riskGroup,
          atRate: sector.atRate,
        };
      }
    }

    return {
      ...rule.calculator,
      countryCode,
      sectorRiskGroups,
    };
  }

  private async findCalculatorId(
    q: TenantQuery,
    code: string,
  ): Promise<string> {
    const result = await q.query<{ id: string }>(
      'SELECT id FROM tax_calculators WHERE code = $1',
      [code],
    );
    const id = result.rows[0]?.id;
    if (!id) {
      throw new InternalServerErrorException(
        `Tax calculator ${code} is not configured in the database.`,
      );
    }
    return id;
  }

  private async addCalculatorUpdate(
    q: TenantQuery,
    assignments: string[],
    params: unknown[],
    calculator: TaxRuleCalculatorInput | null,
  ): Promise<void> {
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };
    if (calculator === null) {
      assignments.push(
        'calculator_id = NULL',
        'standard_rate = NULL',
        'minimum_amount = NULL',
        'minimum_rate = NULL',
        'minimum_base = NULL',
        'at_rate = NULL',
        'reduced_rate = NULL',
        'reduced_rate_condition = NULL',
        'exemption_rules = NULL',
      );
      return;
    }
    const calculatorId = await this.findCalculatorId(q, calculator.code);
    assignments.push(`calculator_id = ${addParam(calculatorId)}`);
    assignments.push(
      `standard_rate = ${addParam(calculator.standardRate ?? null)}`,
    );
    assignments.push(
      `minimum_amount = ${addParam(calculator.minimumAmount ?? null)}`,
    );
    assignments.push(
      `minimum_rate = ${addParam(calculator.minimumRate ?? null)}`,
    );
    assignments.push(
      `minimum_base = ${addParam(calculator.minimumBase ?? null)}`,
    );
    assignments.push(`at_rate = ${addParam(calculator.atRate ?? null)}`);
    assignments.push(
      `reduced_rate = ${addParam(calculator.reducedRate ?? null)}`,
    );
    const reducedCondition = calculator.reducedRateCondition;
    assignments.push(
      `reduced_rate_condition = ${addParam(
        reducedCondition ? JSON.stringify(reducedCondition) : null,
      )}::jsonb`,
    );
    const exemptionRules = calculator.exemptionRules;
    assignments.push(
      `exemption_rules = ${addParam(
        exemptionRules ? JSON.stringify(exemptionRules) : null,
      )}::jsonb`,
    );
  }
}
