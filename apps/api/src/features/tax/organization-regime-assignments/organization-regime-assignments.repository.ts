/**
 * Rôle : Dépôt SQL de la table `organization_regime_assignments` (feature tax). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : organization_regime_assignments
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OrganizationRegimeAssignmentsRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: OrganizationRegimeAssignmentsRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateOrganizationRegimeAssignmentsDto): Promise<OrganizationRegimeAssignmentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOrganizationRegimeAssignmentsDto, rowVersion: number): Promise<OrganizationRegimeAssignmentsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - Verrou optimiste : UPDATE ... WHERE id = $1 AND row_version = $2, échec → 409.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Pagination par curseur (clé composite created_at DESC, id) — pas OFFSET.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table organization_regime_assignments. */
export interface OrganizationRegimeAssignmentsRow {
  id: string;
  organization_id: string;
  created_at: string;
  updated_at: string;
  row_version: number;
  regime_id: string;
  valid_during: string;
  source: string;
  assigned_by: string | null;
}

/**
 * Dépôt SQL de la table `organization_regime_assignments`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class OrganizationRegimeAssignmentsRepository extends SqlRepository {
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
  ): Promise<OrganizationRegimeAssignmentsRow | null> {
    return this.queryOne<OrganizationRegimeAssignmentsRow>(
      ctx,
      'SELECT * FROM organization_regime_assignments WHERE id = $1',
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
  ): Promise<OrganizationRegimeAssignmentsRow[]> {
    return this.query<OrganizationRegimeAssignmentsRow>(
      ctx,
      'SELECT * FROM organization_regime_assignments ORDER BY created_at DESC, id DESC LIMIT $1',
      [Math.min(Math.max(limit, 1), 200)],
    );
  }

  async assign(
    ctx: TenantContext,
    organizationId: string,
    input: {
      regimeId: string;
      validFrom: string;
      validThrough: string | null;
      source:
        'declared_by_user' | 'determined_by_rules' | 'official_confirmation';
    },
  ): Promise<OrganizationRegimeAssignmentsRow | null> {
    return this.queryOne<OrganizationRegimeAssignmentsRow>(
      ctx,
      `INSERT INTO organization_regime_assignments
         (organization_id, regime_id, valid_during, source, assigned_by)
       VALUES (
         $1, $2,
         daterange($3::date, CASE WHEN $4::date IS NULL THEN NULL ELSE $4::date + 1 END, '[)'),
         $5, $6
       )
       RETURNING id, organization_id, regime_id, valid_during::text AS valid_during,
                 source, assigned_by, created_at`,
      [
        organizationId,
        input.regimeId,
        input.validFrom,
        input.validThrough,
        input.source,
        ctx.userId,
      ],
    );
  }

  // TODO: create/update/delete selon caps de la feature
}
