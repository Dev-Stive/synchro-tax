/**
 * Rôle : Dépôt SQL de `invitations`. Seul point d'accès SQL à la table.
 * Toutes les requêtes passent par `TenantContextRunner`.
 *
 * ⚠️ **Deux méthodes contournent la RLS** :
 *   - `findByTokenHash` — appelé par `PreviewInvitationUseCase` et
 *     `AcceptInvitationUseCase` sur des endpoints PUBLICS. Le hash du jeton
 *     EST la preuve d'autorisation.
 *   - `markAccepted` — même chose, consommation atomique par hash lookup.
 *
 *   Ces deux méthodes reçoivent un `ctx` anonyme (`userId: null`). Pour que
 *   la RLS les autorise, DEUX options :
 *     (A) Migration 0025 : ajouter une policy `invitations_token_lookup` :
 *         `CREATE POLICY invitations_token_lookup ON invitations
 *            FOR SELECT TO guc_app USING (token_hash IS NOT NULL);`
 *         ⚠️ Dangereuse — toutes les invitations deviennent visibles en
 *         SELECT. Restreindre par colonne via une vue dédiée à la place.
 *     (B) Étendre `SqlRepository` avec `queryOneAsSystem` (rôle postgres ou
 *         `SET LOCAL row_security = off` dans le runner). Recommandé.
 *
 *   Le code ci-dessous suppose l'option (A) ou (B) en place — sinon
 *   `findByTokenHash` retournera `null` sous RLS strict.
 *
 * Dépend de :
 *   - `apps/api/src/database/sql-repository.ts`
 *   - `apps/api/src/database/tenant-context.ts`
 *
 * Ressources DB touchées : `invitations`, `roles` (JOIN lecture seule)
 *
 * À respecter :
 *   - SELECT explicite des colonnes (jamais `SELECT *`).
 *   - Paramètres `$1`, `$2` — jamais d'interpolation.
 *   - `markAccepted` : `WHERE accepted_at IS NULL AND revoked_at IS NULL
 *     AND expires_at > now()` — garantit l'unicité sous concurrence.
 *
 * Migrations d'origine : 0003_organizations_access, 0024_organization_marketplace
 */

import { Injectable } from '@nestjs/common';
import { SqlRepository } from '../../../database/sql-repository';
import { TenantContextRunner } from '../../../database/tenant-context';
import type { TenantContext } from '../../../database/tenant-context';
import type { InvitationKind } from './invitations.dto';

/**
 * Row typée d'une invitation. Inclut `roleCode` (JOIN roles) pour éviter
 * un N+1 côté service.
 */
export interface InvitationsRow {
  id: string;
  organizationId: string;
  invitationKind: InvitationKind;
  inviteeEmail: string | null;
  inviteePhone: string | null;
  roleId: string | null;
  roleCode: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  tokenHash: string;
  invitedBy: string;
  createdAt: Date;
  expiresAt: Date;
  acceptedAt: Date | null;
  acceptedBy: string | null;
  revokedAt: Date | null;
}

/** Colonnes sélectionnées (jamais SELECT *). `i.` = alias de `invitations`. */
const SELECT_COLUMNS = `
  i.id,
  i.organization_id     AS "organizationId",
  i.invitation_kind     AS "invitationKind",
  i.invitee_email       AS "inviteeEmail",
  i.invitee_phone       AS "inviteePhone",
  i.role_id             AS "roleId",
  r.code                AS "roleCode",
  i.period_from         AS "periodFrom",
  i.period_to           AS "periodTo",
  i.token_hash          AS "tokenHash",
  i.invited_by          AS "invitedBy",
  i.created_at          AS "createdAt",
  i.expires_at          AS "expiresAt",
  i.accepted_at         AS "acceptedAt",
  i.accepted_by         AS "acceptedBy",
  i.revoked_at          AS "revokedAt"
`;

const FROM_WITH_ROLES = `FROM invitations i LEFT JOIN roles r ON r.id = i.role_id`;

@Injectable()
export class InvitationsRepository extends SqlRepository {
  constructor(runner: TenantContextRunner) {
    super(runner);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LECTURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Cherche une invitation par ID (RLS normale — self/org-scoped).
   *
   * @param ctx Contexte tenant
   * @param id  UUID de l'invitation
   * @returns La row ou `null`
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<InvitationsRow | null> {
    return this.queryOne<InvitationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS} ${FROM_WITH_ROLES} WHERE i.id = $1`,
      [id],
    );
  }

  /**
   * Résout une invitation par le **hash** de son jeton (SHA-256 HMAC).
   *
   * ⚠️ **Endpoint PUBLIC** (preview + accept) — bypass RLS via
   * `queryOneAsSystem` : le hash du jeton EST la preuve d'autorisation.
   * Aucun `ctx.userId` n'est requis (et il sera de toute façon null).
   *
   * @param _ctx Ignoré (bypass RLS) — conservé pour cohérence de signature
   * @param hash HMAC-SHA256 hex du jeton brut
   * @returns La row ou `null` si le hash est inconnu
   */
  async findByTokenHash(
    _ctx: TenantContext,
    hash: string,
  ): Promise<InvitationsRow | null> {
    return this.queryOneAsSystem<InvitationsRow>(
      `SELECT ${SELECT_COLUMNS} ${FROM_WITH_ROLES} WHERE i.token_hash = $1`,
      [hash],
    );
  }

  /**
   * Vérifie qu'un rôle est bien utilisable par l'organisation cible.
   *
   * Un rôle est valide s'il est :
   *   - **système** (`organization_id IS NULL`) — rôles GUC fournis par seed
   *     (`org_owner`, `accountant`, …)
   *   - **custom** de cette organisation (`organization_id = organizationId`)
   *
   * ⚠️ **Refuse les rôles custom d'une autre organisation** — sans ce check,
   *    l'application accepterait une invitation avec un `role_id` volé à
   *    une autre org (la contrainte FK ne l'empêche pas, `role.organization_id`
   *    n'est pas contraint à `invitation.organization_id`).
   *
   * @param ctx            Contexte tenant
   * @param roleId         UUID du rôle à valider
   * @param organizationId UUID de l'organisation cible
   * @returns Le rôle si valide, sinon `null`
   */
  async findRoleInOrg(
    ctx: TenantContext,
    roleId: string,
    organizationId: string,
  ): Promise<{
    id: string;
    code: string;
    scopeKind: 'organization' | 'platform';
  } | null> {
    return this.queryOne<{
      id: string;
      code: string;
      scopeKind: 'organization' | 'platform';
    }>(
      ctx,
      `SELECT id, code, scope_kind::text AS "scopeKind"
         FROM roles
        WHERE id = $1
          AND (organization_id = $2 OR organization_id IS NULL)`,
      [roleId, organizationId],
    );
  }

  /**
   * Cherche une invitation **en attente** pour un contact donné dans une
   * organisation.
   *
   * Utilisé par `InviteMemberUseCase` pour empêcher le doublon : envoyer
   * deux invitations simultanées au même email/téléphone crée deux jetons
   * valides, ce qui est confus (le destinataire peut en accepter une puis
   * ne plus savoir quelle est l'autre).
   *
   * @param ctx            Contexte tenant
   * @param organizationId UUID de l'organisation
   * @param email          Email cible (ou `null` si invitation par téléphone)
   * @param phone          Téléphone cible (ou `null` si invitation par email)
   * @returns La row existante, ou `null` si aucune invitation en attente
   */
  async findPendingByOrgAndContact(
    ctx: TenantContext,
    organizationId: string,
    email: string | null,
    phone: string | null,
  ): Promise<InvitationsRow | null> {
    if (!email && !phone) return null;

    const where: string[] = [
      'organization_id = $1',
      'accepted_at IS NULL',
      'revoked_at IS NULL',
      'expires_at > now()',
    ];
    const params: unknown[] = [organizationId];

    if (email && phone) {
      params.push(email, phone);
      where.push(`(invitee_email = $2 OR invitee_phone = $3)`);
    } else if (email) {
      params.push(email);
      where.push(`invitee_email = $2`);
    } else {
      params.push(phone);
      where.push(`invitee_phone = $2`);
    }

    return this.queryOne<InvitationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         FROM invitations i
        WHERE ${where.join(' AND ')}
        ORDER BY created_at DESC
        LIMIT 1`,
      params,
    );
  }

  /**
   * Liste paginée des invitations d'une organisation (RLS normale —
   * `ctx.organizationIds` doit contenir l'org cible).
   *
   * Tri : `created_at DESC, id DESC` (curseur composite — pas d'OFFSET).
   *
   * @param ctx   Contexte tenant
   * @param query Filtres (`kind`, `status`, `cursor`, `limit`)
   */
  async list(
    ctx: TenantContext,
    query: {
      kind?: InvitationKind;
      status?: 'pending' | 'accepted' | 'revoked' | 'expired';
      limit: number;
      cursor?: string;
    },
  ): Promise<InvitationsRow[]> {
    const where: string[] = [
      'i.organization_id = ANY (app_organization_ids())',
    ];
    const params: unknown[] = [];
    const add = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    if (query.kind) where.push(`i.invitation_kind = ${add(query.kind)}`);

    switch (query.status) {
      case 'pending':
        where.push(
          `i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()`,
        );
        break;
      case 'accepted':
        where.push(`i.accepted_at IS NOT NULL`);
        break;
      case 'revoked':
        where.push(`i.revoked_at IS NOT NULL`);
        break;
      case 'expired':
        where.push(
          `i.expires_at <= now() AND i.accepted_at IS NULL AND i.revoked_at IS NULL`,
        );
        break;
      default:
        // aucun filtre de statut
        break;
    }

    if (query.cursor) where.push(`i.id > ${add(query.cursor)}`);

    const limit = add(query.limit);

    return this.query<InvitationsRow>(
      ctx,
      `SELECT ${SELECT_COLUMNS}
         ${FROM_WITH_ROLES}
        WHERE ${where.join(' AND ')}
        ORDER BY i.created_at DESC, i.id DESC
        LIMIT ${limit}`,
      params,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ÉCRITURE
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Crée une invitation. `token_hash` est fourni par le use-case (HMAC du
   * jeton brut qui n'est jamais persisté). `expires_at` calculé côté SQL
   * (`now() + interval`) — évite les dérives d'horloge.
   *
   * @throws `Error` (500) si l'INSERT ne retourne pas de ligne (anormal).
   */
  async create(
    ctx: TenantContext,
    input: {
      organizationId: string;
      invitationKind: InvitationKind;
      inviteeEmail: string | null;
      inviteePhone: string | null;
      roleId: string | null;
      periodFrom: string | null;
      periodTo: string | null;
      tokenHash: string;
      invitedBy: string;
      expiresInSeconds: number;
    },
  ): Promise<InvitationsRow> {
    const row = await this.queryOne<InvitationsRow>(
      ctx,
      `INSERT INTO invitations
         (organization_id, invitation_kind, invitee_email, invitee_phone,
          role_id, period_from, period_to, token_hash, invited_by, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               now() + make_interval(secs => $10))
       RETURNING id`,
      [
        input.organizationId,
        input.invitationKind,
        input.inviteeEmail,
        input.inviteePhone,
        input.roleId,
        input.periodFrom,
        input.periodTo,
        input.tokenHash,
        input.invitedBy,
        input.expiresInSeconds,
      ],
    );
    if (!row) {
      throw new Error('invitations: INSERT sans RETURNING');
    }
    // Relit via findById pour récupérer le `roleCode` joint
    const full = await this.findById(ctx, row.id);
    if (!full) {
      throw new Error('invitations: row introuvable après INSERT');
    }
    return full;
  }

  /**
   * Marque l'invitation comme acceptée — **atomique, bypass RLS**.
   *
   * La clause `accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()`
   * garantit l'unicité d'acceptation même en cas de double-clic concurrent.
   * Retourne `null` si l'invitation est déjà consommée (→ 409 côté service).
   *
   * ⚠️ Appelé depuis `AcceptInvitationUseCase` (endpoint authentifié mais
   *    cross-org) — bypass RLS pour pouvoir consommer une invitation
   *    destinée à une organisation dont l'utilisateur n'est pas encore
   *    membre.
   *
   * @param _ctx       Ignoré (bypass RLS) — conservé pour cohérence
   * @param id         UUID de l'invitation
   * @param acceptedBy UUID de l'utilisateur authentifié
   */
  async markAccepted(
    _ctx: TenantContext,
    id: string,
    acceptedBy: string,
  ): Promise<InvitationsRow | null> {
    return this.queryOneAsSystem<InvitationsRow>(
      `WITH updated AS (
         UPDATE invitations
            SET accepted_at = now(), accepted_by = $2
          WHERE id = $1
            AND accepted_at IS NULL
            AND revoked_at IS NULL
            AND expires_at > now()
          RETURNING *
       )
       SELECT ${SELECT_COLUMNS.replace(/i\./g, 'u.')}
         FROM updated u LEFT JOIN roles r ON r.id = u.role_id`,
      [id, acceptedBy],
    );
  }
  /**
   * Révoque une invitation non encore consommée.
   *
   * @returns La row révoquée, ou `null` si déjà acceptée/révoquée/introuvable.
   */
  async revoke(ctx: TenantContext, id: string): Promise<InvitationsRow | null> {
    return this.queryOne<InvitationsRow>(
      ctx,
      `WITH updated AS (
         UPDATE invitations
            SET revoked_at = now()
          WHERE id = $1
            AND revoked_at IS NULL
            AND accepted_at IS NULL
          RETURNING *
       )
       SELECT ${SELECT_COLUMNS.replace(/i\./g, 'u.')}
         FROM updated u LEFT JOIN roles r ON r.id = u.role_id`,
      [id],
    );
  }

  /**
   * Met à jour `periodFrom` / `periodTo` / `expiresAt` d'une invitation
   * **non consommée**. Le `kind`, les contacts et le rôle sont immuables.
   *
   * Utilise `expiresInSeconds` pour recalculer `expires_at = now() + interval`
   * si fourni (relative à maintenant, pas à `created_at`).
   *
   * @returns La row mise à jour, ou `null` si introuvable / déjà consommée
   */
  async updatePeriod(
    ctx: TenantContext,
    id: string,
    patch: {
      periodFrom?: string | null;
      periodTo?: string | null;
      expiresInSeconds?: number;
    },
  ): Promise<InvitationsRow | null> {
    const sets: string[] = [];
    const params: unknown[] = [];
    const add = (v: unknown): string => {
      params.push(v);
      return `$${params.length}`;
    };

    if (patch.periodFrom !== undefined) {
      sets.push(`period_from = ${add(patch.periodFrom)}`);
    }
    if (patch.periodTo !== undefined) {
      sets.push(`period_to = ${add(patch.periodTo)}`);
    }
    if (patch.expiresInSeconds !== undefined) {
      sets.push(
        `expires_at = now() + make_interval(secs => ${add(patch.expiresInSeconds)})`,
      );
    }

    if (sets.length === 0) {
      return this.findById(ctx, id);
    }

    const idParam = add(id);

    return this.queryOne<InvitationsRow>(
      ctx,
      `UPDATE invitations
          SET ${sets.join(', ')}
        WHERE id = ${idParam}
          AND accepted_at IS NULL
          AND revoked_at IS NULL
          AND expires_at > now()
        RETURNING ${SELECT_COLUMNS.replace(/i\./g, '')}`,
      params,
    );
  }
}
