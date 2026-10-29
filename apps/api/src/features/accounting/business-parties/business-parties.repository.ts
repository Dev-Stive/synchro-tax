/**
 * Rôle : Dépôt SQL de la table `business_parties` (feature accounting). Seul point d'accès à la table depuis l'API. Toutes les requêtes passent par TenantContextRunner pour que la RLS isole les données entre organisations. Colonnes protégées en écriture : id, organization_id, created_at, created_by, row_version. Retourne des rows typés (jamais de SELECT * non filtré).
 *
 * Dépend de :
 *   - apps/api/src/database/sql-repository.ts
 *   - apps/api/src/database/tenant-context.ts
 *
 * Ressources DB touchées : business_parties
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<BusinessPartiesRow | null>
 *   - list(ctx: TenantContext, limit = 50, cursor?: string): Promise<{rows: BusinessPartiesRow[], nextCursor: string | null}>
 *   - create(ctx: TenantContext, dto: CreateBusinessPartiesDto): Promise<BusinessPartiesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateBusinessPartiesDto, rowVersion: number): Promise<BusinessPartiesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - SELECT/INSERT/UPDATE/DELETE toujours paramétrés ($1, $2) — jamais d'interpolation.
 *   - Verrou optimiste : UPDATE ... WHERE id = $1 AND row_version = $2, échec → 409.
 *   - RLS appliquée par la base — set_config('app.organization_ids') fait par TenantContextRunner.
 *   - Pagination par curseur (clé composite created_at DESC, id) — pas OFFSET.
 *   - Mappe les codes SQLSTATE via pgErrorToHttp() — jamais de message PG brut remonté.
 *
 * Migrations d'origine : 0004_accounting
 */
import { Injectable } from '@nestjs/common';

import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';

/** Row typé de la table business_parties. */
export interface BusinessPartiesRow {
  id: string;
  organization_id: string;
  created_at: string;
  updated_at: string;
  row_version: number;
  // TODO: colonnes métier
}

/**
 * Dépôt SQL de la table `business_parties`.
 * Les requêtes utilisent les helpers de SqlRepository et son runner RLS.
 */
@Injectable()
export class BusinessPartiesRepository extends SqlRepository {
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
  ): Promise<BusinessPartiesRow | null> {
    return this.queryOne<BusinessPartiesRow>(
      ctx,
      'SELECT * FROM business_parties WHERE id = $1',
      [id],
    );
  }

  /**
   * Liste paginée.
   *
   * @param ctx Contexte tenant
   * @param limit Nombre max (défaut 50, max 200)
   */
  async list(ctx: TenantContext, limit = 50): Promise<BusinessPartiesRow[]> {
    return this.query<BusinessPartiesRow>(
      ctx,
      'SELECT * FROM business_parties ORDER BY created_at DESC, id DESC LIMIT $1',
      [Math.min(Math.max(limit, 1), 200)],
    );
  }

  /**
   * Cherche une `business_party` liée à un compte utilisateur dans une
   * organisation donnée.
   *
   * Utilisé par `LoginByOrgUseCase` (détermination du flag `isCustomer`)
   * et par `AcceptInvitationUseCase` (anti-doublon avant acceptation).
   *
   * ⚠️ `user_id` peut être NULL (partie créée manuellement sans compte).
   *    Cette méthode filtre uniquement les parties **liées** à un compte.
   *
   * @param ctx            Contexte tenant
   * @param organizationId UUID de l'organisation
   * @param userId         UUID du compte
   * @returns La row minimale, ou `null` si non liée
   */
  async findByOrgAndUser(
    ctx: TenantContext,
    organizationId: string,
    userId: string,
  ): Promise<{ id: string; isCustomer: boolean; isSupplier: boolean } | null> {
    return this.queryOne<{
      id: string;
      isCustomer: boolean;
      isSupplier: boolean;
    }>(
      ctx,
      `SELECT id,
              is_customer AS "isCustomer",
              is_supplier AS "isSupplier"
         FROM business_parties
        WHERE organization_id = $1
          AND user_id = $2
          AND archived_at IS NULL`,
      [organizationId, userId],
    );
  }

  /**
   * Crée une `business_party` liée à un compte utilisateur.
   *
   * Utilisé par :
   *   - `RegisterForOrgUseCase` (signup_source = 'landing')
   *   - `AcceptInvitationUseCase` (signup_source = 'invitation')
   *
   * ⚠️ La contrainte `business_parties_org_user_key` (0024) rejette un
   *    doublon (org, user) → SQLSTATE 23505 → 409 côté filtre.
   *
   * @param ctx   Contexte tenant (RLS : organizationIds doit inclure org.id)
   * @param input Champs requis + signup_source
   * @returns La row minimale (id + flags)
   */
  async createForUser(
    ctx: TenantContext,
    input: {
      organizationId: string;
      userId: string;
      name: string;
      email: string | null;
      phone: string | null;
      isCustomer: boolean;
      isSupplier: boolean;
      signupSource:
        'landing' | 'marketplace' | 'invitation' | 'manual' | 'import';
      invitedBy: string | null;
    },
  ): Promise<{ id: string; isCustomer: boolean; isSupplier: boolean }> {
    const row = await this.queryOne<{
      id: string;
      isCustomer: boolean;
      isSupplier: boolean;
    }>(
      ctx,
      `INSERT INTO business_parties
         (organization_id, user_id, name, email, phone,
          is_customer, is_supplier,
          signup_source, invited_by, signup_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       RETURNING id,
                 is_customer AS "isCustomer",
                 is_supplier AS "isSupplier"`,
      [
        input.organizationId,
        input.userId,
        input.name,
        input.email,
        input.phone,
        input.isCustomer,
        input.isSupplier,
        input.signupSource,
        input.invitedBy,
      ],
    );
    if (!row) {
      throw new Error('business_parties: INSERT sans RETURNING');
    }
    return row;
  }

  // TODO: create/update/delete selon caps de la feature
}
