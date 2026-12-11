/**
 * Rôle : Dépôt SQL de la table `tax_calculation_entries` (feature tax). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : tax_calculation_entries
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxCalculationEntriesRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: TaxCalculationEntriesRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateTaxCalculationEntriesDto): Promise<TaxCalculationEntriesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxCalculationEntriesDto, rowVersion: number): Promise<TaxCalculationEntriesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - Verrou optimiste : UPDATE ... WHERE id = $1 AND row_version = $2, échec → 409.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Pagination par curseur (clé composite created_at DESC, id) — pas OFFSET.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table tax_calculation_entries. */
export interface TaxCalculationEntriesRow {
  calculation_id: string;
  accounting_entry_id: string;
  organization_id: string;
  amount_used: string;
}

/**
 * Dépôt SQL de la table `tax_calculation_entries`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class TaxCalculationEntriesRepository extends SqlRepository {
  /**
   * Injecte le runner transactionnel partagé par le module base de données.
   *
   * @param runner Exécuteur utilisant le pool PostgreSQL Nest partagé
   */
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  /**
   * Cherche une ligne par identifiant.
   *
   * @param ctx Contexte tenant (RLS)
   * @param id UUID de la ligne
   * @returns La ligne trouvée, ou null
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<TaxCalculationEntriesRow | null> {
    return this.queryOne<TaxCalculationEntriesRow>(
      ctx,
      'SELECT * FROM tax_calculation_entries WHERE calculation_id = $1 ORDER BY accounting_entry_id LIMIT 1',
      [id],
    );
  }

  /**
   * Liste paginée.
   *
   * @param ctx Contexte tenant
   * @param limit Nombre max (défaut 50, max 200)
   */
  async list(
    ctx: TenantContext,
    limit = 50,
  ): Promise<TaxCalculationEntriesRow[]> {
    return this.query<TaxCalculationEntriesRow>(
      ctx,
      'SELECT * FROM tax_calculation_entries ORDER BY calculation_id DESC, accounting_entry_id DESC LIMIT $1',
      [Math.min(Math.max(limit, 1), 200)],
    );
  }

  async listForCalculation(
    ctx: TenantContext,
    calculationId: string,
  ): Promise<TaxCalculationEntriesRow[]> {
    return this.query<TaxCalculationEntriesRow>(
      ctx,
      `SELECT * FROM tax_calculation_entries
       WHERE calculation_id = $1 ORDER BY accounting_entry_id`,
      [calculationId],
    );
  }

  // TODO: create/update/delete selon caps de la feature
}
