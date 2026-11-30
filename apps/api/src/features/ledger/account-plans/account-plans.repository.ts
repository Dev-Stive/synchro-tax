import { Injectable } from '@nestjs/common';

import {
  buildCursorClause,
  encodeCursor,
} from '../../../common/pagination/cursor';
import { SqlRepository } from '../../../database/sql-repository';
import type { TenantContext } from '../../../database/tenant-context';
import { TenantContextRunner } from '../../../database/tenant-context';
import type {
  CreateAccountPlanDto,
  ListAccountPlansQuery,
  UpdateAccountPlanDto,
} from './account-plans.dto';

export interface AccountPlansRow {
  id: string;
  code: string;
  version: string;
  name: string;
  countryCode: string | null;
  status: 'draft' | 'validated' | 'retired';
  sourceReference: string | null;
  validatedBy: string | null;
  validatedAt: Date | null;
  createdBy: string;
  createdAt: Date;
}

const SELECT_COLUMNS = `
  id,
  code,
  version,
  name,
  country_code AS "countryCode",
  status,
  source_reference AS "sourceReference",
  validated_by AS "validatedBy",
  validated_at AS "validatedAt",
  created_by AS "createdBy",
  created_at AS "createdAt"
`;

@Injectable()
export class AccountPlansRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<AccountPlansRow | null> {
    return this.queryOne<AccountPlansRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} FROM account_plans WHERE id = $1`,
      [id],
    );
  }

  async list(
    ctx: TenantContext,
    query: ListAccountPlansQuery,
  ): Promise<{ rows: AccountPlansRow[]; nextCursor: string | null }> {
    const where: string[] = [];
    const params: unknown[] = [];
    const addParam = (value: unknown): string => {
      params.push(value);
      return `$${params.length}`;
    };

    if (query.status) {
      where.push(`status = ${addParam(query.status)}`);
    }
    if (query.countryCode) {
      where.push(`country_code = ${addParam(query.countryCode)}`);
    }
    if (query.q) {
      const pattern = `%${query.q.replace(/[%_]/g, '\\$&')}%`;
      const search = addParam(pattern);
      where.push(
        `(code ILIKE ${search} ESCAPE '\\' OR name ILIKE ${search} ESCAPE '\\')`,
      );
    }

    const cursorClause = buildCursorClause(query.cursor, params.length + 1);
    if (cursorClause) {
      where.push(cursorClause.where);
      params.push(...cursorClause.params);
    }

    const limitParam = addParam(query.limit + 1);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await this.query<AccountPlansRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM account_plans
         ${whereSql}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limitParam}`,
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

  async create(
    ctx: TenantContext,
    userId: string,
    input: CreateAccountPlanDto,
  ): Promise<AccountPlansRow> {
    const row = await this.queryOne<AccountPlansRow>(
      ctx,
      `INSERT INTO account_plans (
         code, version, name, country_code, source_reference, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.code,
        input.version,
        input.name,
        input.countryCode ?? null,
        input.sourceReference ?? null,
        userId,
      ],
    );
    if (!row) throw new Error('account_plans: INSERT sans RETURNING');
    return row;
  }

  async update(
    ctx: TenantContext,
    id: string,
    input: UpdateAccountPlanDto,
  ): Promise<AccountPlansRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    if (input.name !== undefined) {
      params.push(input.name);
      sets.push(`name = $${params.length}`);
    }
    if (input.countryCode !== undefined) {
      params.push(input.countryCode);
      sets.push(`country_code = $${params.length}`);
    }
    if (input.sourceReference !== undefined) {
      params.push(input.sourceReference);
      sets.push(`source_reference = $${params.length}`);
    }

    params.push(id);
    return this.queryOne<AccountPlansRow>(
      ctx,
      `UPDATE account_plans
          SET ${sets.join(', ')}
        WHERE id = $${params.length}
          AND status = 'draft'
       RETURNING ${SELECT_COLUMNS}`,
      params,
    );
  }

  async validate(
    ctx: TenantContext,
    id: string,
    userId: string,
  ): Promise<AccountPlansRow | null> {
    return this.queryOne<AccountPlansRow>(
      ctx,
      `UPDATE account_plans
          SET status = 'validated',
              validated_by = $1,
              validated_at = now()
        WHERE id = $2
          AND status = 'draft'
          AND created_by <> $1
          AND source_reference IS NOT NULL
          AND char_length(btrim(source_reference)) > 0
       RETURNING ${SELECT_COLUMNS}`,
      [userId, id],
    );
  }

  async deleteDraft(ctx: TenantContext, id: string): Promise<boolean> {
    const deleted = await this.execute(
      ctx,
      `DELETE FROM account_plans
        WHERE id = $1
          AND status = 'draft'`,
      [id],
    );
    return deleted > 0;
  }
}
