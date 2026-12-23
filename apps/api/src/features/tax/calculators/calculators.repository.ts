/**
 * Adaptateur SQL en lecture seule du catalogue de calculateurs.
 *
 * Le registre est administré par migration; les requêtes plateforme ne
 * modifient ni les calculateurs ni les paramètres métier des règles.
 *
 * Ressources DB lues : `tax_calculators`, `tax_rules`.
 */
import { Injectable } from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { ListTaxCalculatorsQuery } from './calculators.dto';

/** Projection SQL du registre et de son usage dans les règles existantes. */
export interface TaxCalculatorCatalogRow {
  code: string;
  name: string;
  description: string | null;
  kind: 'progressive' | 'percentage' | 'composite' | 'threshold' | 'special';
  config: Record<string, unknown>;
  rulesCount: number;
  createdAt: Date;
}

interface TaxCalculatorCatalogPageRow extends TaxCalculatorCatalogRow {
  id: string;
  cursorTimestamp: string;
  total: number;
}

const SELECT_COLUMNS = `
  c.code,
  c.name,
  c.description,
  c.kind,
  c.config,
  count(r.id)::int AS "rulesCount",
  c.created_at AS "createdAt"`;

/** Dépôt SQL du catalogue technique des calculateurs fiscaux. */
@Injectable()
export class TaxCalculatorsRepository extends SqlRepository {
  /** @param runner Runner partagé qui applique le contexte de session/RLS. */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Liste les calculateurs du registre, éventuellement filtrés par type ou texte.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param query Filtres validés par Zod.
   * @returns Calculators ordonnés par code, avec leur nombre d'utilisations.
   */
  async list(
    ctx: TenantContext,
    query: ListTaxCalculatorsQuery,
  ): Promise<{
    rows: TaxCalculatorCatalogRow[];
    nextCursor: string | null;
    total: number;
  }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.kind) where.push(`c.kind = ${addParam(query.kind)}`);
    if (query.q) {
      const escaped = query.q.replace(
        /[\\%_]/g,
        (character) => `\\${character}`,
      );
      const pattern = addParam(`%${escaped}%`);
      where.push(
        `(c.code ILIKE ${pattern} ESCAPE '\\' OR c.name ILIKE ${pattern} ESCAPE '\\' OR c.description ILIKE ${pattern} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) params.push(...cursorClause.params);
    params.push(query.limit + 1);

    const pageRows = await this.query<TaxCalculatorCatalogPageRow>(
      ctx,
      `WITH filtered_calculators AS (
         SELECT c.id,
                c.code,
                c.name,
                c.description,
                c.kind,
                c.config,
                count(r.id)::int AS rules_count,
                c.created_at,
                c.created_at::text AS cursor_timestamp,
                count(*) OVER()::int AS total
           FROM tax_calculators c
           LEFT JOIN tax_rules r ON r.calculator_id = c.id
           ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
          GROUP BY c.id
       )
       SELECT id,
              code,
              name,
              description,
              kind,
              config,
              rules_count AS "rulesCount",
              created_at AS "createdAt",
              cursor_timestamp AS "cursorTimestamp",
              total
         FROM filtered_calculators
         ${cursorClause ? `WHERE ${cursorClause.where}` : ''}
        ORDER BY created_at DESC, id DESC
        LIMIT $${params.length}`,
      params,
    );
    const hasMore = pageRows.length > query.limit;
    const rows = hasMore ? pageRows.slice(0, query.limit) : pageRows;
    const last = rows.at(-1);

    return {
      rows,
      total: rows[0]?.total ?? 0,
      nextCursor:
        hasMore && last
          ? encodeCursor({
              createdAt: last.cursorTimestamp,
              id: last.id,
            })
          : null,
    };
  }

  /**
   * Consulte un calculateur par son code stable.
   *
   * @param ctx Contexte authentifié de l'opérateur plateforme.
   * @param code Code validé du registre.
   * @returns La projection complète ou `null` si le code est absent.
   */
  async findByCode(
    ctx: TenantContext,
    code: string,
  ): Promise<TaxCalculatorCatalogRow | null> {
    return this.queryOne<TaxCalculatorCatalogRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM tax_calculators c
         LEFT JOIN tax_rules r ON r.calculator_id = c.id
        WHERE c.code = $1
        GROUP BY c.id`,
      [code],
    );
  }
}
