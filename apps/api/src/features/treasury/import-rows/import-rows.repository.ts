/**
 * Rôle : Dépôt SQL de la table `import_rows` (feature treasury). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : import_rows
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<ImportRowsRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: ImportRowsRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateImportRowsDto): Promise<ImportRowsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateImportRowsDto, rowVersion: number): Promise<ImportRowsRow>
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

/** Row typé de la table import_rows. */
export interface ImportRowsRow {
  id: string;
  organization_id: string;
  batch_id: string;
  row_number: number;
  status: 'accepted' | 'rejected' | 'duplicate';
  fingerprint: string | null;
  raw: Record<string, unknown>;
  error_code: string | null;
  error_detail: string | null;
  target_type: string | null;
  target_id: string | null;
}

/**
 * Dépôt SQL de la table `import_rows`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class ImportRowsRepository extends SqlRepository {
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
  ): Promise<ImportRowsRow | null> {
    return this.queryOne<ImportRowsRow>(
      ctx,
      `SELECT id, organization_id, batch_id, row_number, status, fingerprint,
              raw, error_code, error_detail, target_type, target_id
         FROM import_rows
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
  ): Promise<ImportRowsRow[]> {
    return this.query<ImportRowsRow>(
      ctx,
      `SELECT id, organization_id, batch_id, row_number, status, fingerprint,
              raw, error_code, error_detail, target_type, target_id
         FROM import_rows
        WHERE organization_id = $1
        ORDER BY batch_id DESC, row_number ASC
        LIMIT $2`,
      [organizationId, Math.min(Math.max(limit, 1), 200)],
    );
  }

  // TODO: create/update/delete selon caps de la feature
}
