/**
 * Rôle : Dépôt SQL de la table `import_batches` (feature treasury). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : import_batches
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ImportBatchesRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: ImportBatchesRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateImportBatchesDto): Promise<ImportBatchesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateImportBatchesDto, rowVersion: number): Promise<ImportBatchesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - Verrou optimiste : UPDATE ... WHERE id = $1 AND row_version = $2, échec → 409.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Pagination par curseur (clé composite created_at DESC, id) — pas OFFSET.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0017_treasury_ledger
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table import_batches. */
export interface ImportBatchesRow {
  id: string;
  organization_id: string;
  kind: 'bank_statement' | 'accounting_entries' | 'parties' | 'invoices';
  source_document_id: string | null;
  financial_account_id: string | null;
  status: 'uploaded' | 'validated' | 'applied' | 'failed' | 'cancelled';
  total_rows: number;
  accepted_rows: number;
  rejected_rows: number;
  duplicate_rows: number;
  error_summary: string | null;
  created_by: string;
  created_at: string;
  applied_at: string | null;
  applied_by: string | null;
}

/**
 * Dépôt SQL de la table `import_batches`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class ImportBatchesRepository extends SqlRepository {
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
    organizationId: string,
    id: string,
  ): Promise<ImportBatchesRow | null> {
    return this.queryOne<ImportBatchesRow>(
      ctx,
      `SELECT id, organization_id, kind, source_document_id,
              financial_account_id, status, total_rows, accepted_rows,
              rejected_rows, duplicate_rows, error_summary, created_by,
              created_at, applied_at, applied_by
         FROM import_batches
        WHERE organization_id = $1 AND id = $2`,
      [organizationId, id],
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
    organizationId: string,
    limit = 50,
  ): Promise<ImportBatchesRow[]> {
    return this.query<ImportBatchesRow>(
      ctx,
      `SELECT id, organization_id, kind, source_document_id,
              financial_account_id, status, total_rows, accepted_rows,
              rejected_rows, duplicate_rows, error_summary, created_by,
              created_at, applied_at, applied_by
         FROM import_batches
        WHERE organization_id = $1
        ORDER BY created_at DESC, id DESC
        LIMIT $2`,
      [organizationId, Math.min(Math.max(limit, 1), 200)],
    );
  }

  // TODO: create/update/delete selon caps de la feature
}
