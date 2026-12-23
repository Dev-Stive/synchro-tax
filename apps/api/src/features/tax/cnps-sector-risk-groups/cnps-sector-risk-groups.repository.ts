/**
 * Adaptateur SQL du référentiel secteur → groupe de risque CNPS.
 *
 * Chaque opération utilise le contexte de session et la RLS; la portée
 * nationale provient exclusivement du pays fiscal actif, jamais du client.
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  CreateCnpsSectorRiskGroupDto,
  UpdateCnpsSectorRiskGroupDto,
} from './cnps-sector-risk-groups.dto';

/** Ligne PostgreSQL mappée sur la réponse publique du référentiel. */
export interface CnpsSectorRiskGroupRow {
  id: string;
  countryCode: string;
  sectorCode: string;
  sectorLabel: string;
  riskGroup: 'A' | 'B' | 'C';
  atRate: '0.0175' | '0.025' | '0.05';
  createdAt: Date;
}

/** Colonnes exposées par toutes les lectures de ce dépôt. */
const SELECT_COLUMNS = `
  id,
  country_code AS "countryCode",
  sector_code AS "sectorCode",
  sector_label AS "sectorLabel",
  risk_group AS "riskGroup",
  at_rate::text AS "atRate",
  created_at AS "createdAt"`;

/** Accès SQL au référentiel CNPS, sous contrôle RLS. */
@Injectable()
export class CnpsSectorRiskGroupsRepository extends SqlRepository {
  /** @param runner Runner transactionnel qui pose le périmètre actif de session. */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Liste les secteurs visibles dans le pays fiscal actif.
   *
   * @param ctx Contexte authentifié, incluant la portée fiscale de session.
   * @returns Secteurs du pays actif, triés par code stable.
   */
  async list(ctx: TenantContext): Promise<CnpsSectorRiskGroupRow[]> {
    return this.query<CnpsSectorRiskGroupRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM cnps_sector_risk_groups
        WHERE country_code = public.app_tax_country_code()
        ORDER BY sector_code`,
    );
  }

  /**
   * Crée un secteur dans le pays fiscal actif.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param input Données validées par le DTO de création.
   * @returns La ligne créée; `null` si aucun pays actif n'est défini.
   */
  async create(
    ctx: TenantContext,
    input: CreateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupRow | null> {
    return this.queryOne<CnpsSectorRiskGroupRow>(
      ctx,
      `INSERT INTO cnps_sector_risk_groups
         (country_code, sector_code, sector_label, risk_group, at_rate)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${SELECT_COLUMNS}`,
      [
        ctx.taxCountryCode,
        input.sectorCode,
        input.sectorLabel,
        input.riskGroup,
        input.atRate,
      ],
    );
  }

  /**
   * Met à jour les champs métier d'un secteur sans changer son code stable.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param id UUID du secteur.
   * @param input Champs à modifier validés par le DTO.
   * @returns La ligne modifiée, ou `null` si elle est absente/hors périmètre.
   */
  async update(
    ctx: TenantContext,
    id: string,
    input: UpdateCnpsSectorRiskGroupDto,
  ): Promise<CnpsSectorRiskGroupRow | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];
    const set = (column: string, value: unknown) => {
      values.push(value);
      assignments.push(`${column} = $${values.length}`);
    };

    if (input.sectorLabel !== undefined) set('sector_label', input.sectorLabel);
    if (input.riskGroup !== undefined) set('risk_group', input.riskGroup);
    if (input.atRate !== undefined) set('at_rate', input.atRate);

    values.push(id, ctx.taxCountryCode);
    return this.queryOne<CnpsSectorRiskGroupRow>(
      ctx,
      `UPDATE cnps_sector_risk_groups
          SET ${assignments.join(', ')}
        WHERE id = $${values.length - 1}
          AND country_code = $${values.length}
       RETURNING ${SELECT_COLUMNS}`,
      values,
    );
  }

  /**
   * Supprime un secteur accessible au pays fiscal actif.
   *
   * @param ctx Contexte authentifié et scoped.
   * @param id UUID du secteur.
   * @returns `true` si une ligne a été supprimée.
   */
  async delete(ctx: TenantContext, id: string): Promise<boolean> {
    const deleted = await this.queryOne<{ id: string }>(
      ctx,
      `DELETE FROM cnps_sector_risk_groups
        WHERE id = $1
          AND country_code = $2
       RETURNING id`,
      [id, ctx.taxCountryCode],
    );
    return deleted !== null;
  }
}
