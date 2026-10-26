/**
 * Rôle : Cas d'usage « inviter un membre / client / fournisseur ».
 *
 * Orchestre — en **une seule transaction** (implicite via les méthodes du
 * repository qui partagent la RLS de `ctx`) :
 *
 *   1. Validation cross-org : l'`organizationId` doit être dans
 *      `ctx.organizationIds` (défense en profondeur — `OrganizationGuard`
 *      a déjà filtré au niveau HTTP).
 *   2. Si `kind='staff'` → validation que `roleId` est utilisable par cette
 *      organisation (rôle système OU rôle custom de l'org).
 *   3. Anti-doublon : refuse une seconde invitation en attente pour le
 *      même contact dans la même organisation.
 *   4. Génération d'un jeton opaque (32 octets aléatoires) + calcul de son
 *      HMAC-SHA256 (seul le hash est persisté).
 *   5. INSERT de l'invitation.
 *   6. Retour du **jeton en clair** — dernière et unique occasion pour
 *      l'appelant de le communiquer au destinataire (notification email /
 *      SMS / lien à copier).
 *
 * ⚠️ **Aucun audit `audit_events` écrit ici** — l'`AuditInterceptor`
 *    (intercepteur HTTP global) trace déjà la requête avec `action`,
 *    `object_type` et `object_id` (posé par le controller via
 *    `request.context.auditObjectId`). Ajouter une ligne manuelle créerait
 *    un doublon.
 *
 * Dépend de :
 *   - `../invitations/invitations.repository.ts`
 *   - `../../../config/configuration.ts` (`fastapi.hmacSecret`,
 *     `web.publicUrl`)
 *   - `node:crypto` (`createHmac`, `randomBytes`)
 *   - `../../../database/tenant-context.ts` (type `TenantContext`)
 *
 * Ressources DB touchées : `invitations` (via repository), `roles`
 * (lecture seule, via `findRoleInOrg`).
 *
 * À respecter :
 *   - **Idempotence** : garantie en amont par `IdempotencyInterceptor` sur
 *     la route POST. Au niveau use-case, la protection anti-doublon
 *     (contact + org) couvre le cas « même contact invité deux fois à
 *     quelques heures d'intervalle » — différent de l'idempotence HTTP.
 *   - **Ne jamais retourner `tokenHash`** — le hash ne sort jamais du
 *     service.
 *   - **`token` retourné en clair une seule fois** — aucune API ne permet
 *     de le récupérer ensuite.
 *   - **Refus des rôles hors org** — la sécurité multi-tenant impose de
 *     vérifier `role.organization_id ∈ {null, organizationId}`.
 *   - **Erreurs typées** — `ForbiddenException`, `NotFoundException`,
 *     `BadRequestException`, `ConflictException`. `ProblemDetailsFilter`
 *     convertit en RFC 9457.
 *
 * Migrations d'origine : 0003_organizations_access, 0024_organization_marketplace
 */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes } from 'node:crypto';

import type { AppConfiguration } from '../../../config/configuration';
import type { TenantContext } from '../../../database/tenant-context';
import {
  INVITATION_KINDS,
  type InvitationKind,
} from '../invitations/invitations.dto';
import {
  InvitationsRepository,
  type InvitationsRow,
} from '../invitations/invitations.repository';

// ══════════════════════════════════════════════════════════════════════════════
// TYPES
// ══════════════════════════════════════════════════════════════════════════════

/**
 * Entrée de `execute()`. Aligné sur `CreateInvitationsDto` (Zod validé côté
 * controller) — le use-case reçoit les données déjà validées.
 */
export interface InviteMemberInput {
  invitationKind: InvitationKind;
  inviteeEmail?: string;
  inviteePhone?: string;
  roleId?: string | null;
  periodFrom?: string | null;
  periodTo?: string | null;
  /** TTL en secondes. Défaut Zod : 7 jours (604800). */
  expiresInSeconds: number;
}

/**
 * Résultat de `execute()`.
 *
 * ⚠️ `token` est **exposé en clair une seule fois** — l'appelant (controller)
 *    doit le transmettre au client qui l'enverra par notification (email,
 *    SMS) ou l'affichera (copier-coller). Aucune API ne permet de le
 *    récupérer à nouveau.
 */
export interface InviteMemberResult {
  invitationId: string;
  organizationId: string;
  kind: InvitationKind;
  inviteeEmail: string | null;
  inviteePhone: string | null;
  expiresAt: string;
  /** ⚠️ Jeton en clair — à usage unique côté client. */
  token: string;
  /** URL de prévisualisation — prête à envoyer par notification. */
  previewUrl: string;
}

// ══════════════════════════════════════════════════════════════════════════════
// USE-CASE
// ══════════════════════════════════════════════════════════════════════════════

@Injectable()
export class InviteMemberUseCase {
  private readonly logger = new Logger(InviteMemberUseCase.name);
  private readonly hmacSecret: string;
  private readonly webPublicUrl: string;

  constructor(
    private readonly repo: InvitationsRepository,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.hmacSecret = config.get('fastapi.hmacSecret', { infer: true });
    if (!this.hmacSecret || this.hmacSecret.length < 32) {
      throw new Error(
        '[invite-member] SERVICE_HMAC_SECRET absent ou < 32 caractères.',
      );
    }
    this.webPublicUrl = config.get('web.publicUrl', { infer: true });
  }

  /**
   * Exécute le cas d'usage.
   *
   * @param ctx            Contexte tenant — `ctx.userId` doit être non-null
   *                       (invité par un compte authentifié).
   * @param organizationId Organisation cible (extraite du path par le
   *                       controller, jamais du body).
   * @param input          Données validées par `CreateInvitationsSchema`.
   * @throws ForbiddenException (403) si l'org n'est pas dans
   *         `ctx.organizationIds` ou si `ctx.userId` est null.
   * @throws BadRequestException (400) si `kind` incohérent avec `roleId`.
   * @throws NotFoundException (404) si le rôle fourni n'existe pas / n'est
   *         pas utilisable par cette organisation.
   * @throws ConflictException (409) si une invitation en attente existe
   *         déjà pour ce contact dans cette organisation.
   */
  async execute(
    ctx: TenantContext,
    organizationId: string,
    input: InviteMemberInput,
  ): Promise<InviteMemberResult> {
    // ── 1. Garde-fou multi-tenant ────────────────────────────────────────
    if (!ctx.userId) {
      throw new ForbiddenException({
        type: 'https://guc.cm/errors/auth-required',
        title: 'Authentification requise',
        status: 403,
        code: 'auth.required',
      });
    }
    if (!ctx.organizationIds.includes(organizationId)) {
      // Redondant avec `OrganizationGuard` — défense en profondeur pour les
      // appels directs (workers, tests).
      throw new ForbiddenException({
        type: 'https://guc.cm/errors/forbidden',
        title: 'Organisation inaccessible',
        status: 403,
        code: 'organizations.not_member',
      });
    }

    // ── 2. Cohérence kind ↔ roleId ───────────────────────────────────────
    if (input.invitationKind === 'staff' && !input.roleId) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/bad-request',
        title: 'Rôle requis',
        status: 400,
        detail: 'Une invitation `staff` exige un `roleId`.',
        code: 'invitations.missing_role',
      });
    }
    if (input.invitationKind !== 'staff' && input.roleId) {
      throw new BadRequestException({
        type: 'https://guc.cm/errors/bad-request',
        title: 'Rôle interdit',
        status: 400,
        detail:
          'Une invitation `customer` / `supplier` ne peut pas porter de ' +
          '`roleId`.',
        code: 'invitations.unexpected_role',
      });
    }

    // ── 3. Validation du rôle dans l'organisation ───────────────────────
    if (input.invitationKind === 'staff' && input.roleId) {
      const role = await this.repo.findRoleInOrg(
        ctx,
        input.roleId,
        organizationId,
      );
      if (!role) {
        throw new NotFoundException({
          type: 'https://guc.cm/errors/not-found',
          title: 'Rôle introuvable',
          status: 404,
          detail:
            'Ce rôle n’existe pas ou n’est pas utilisable par cette ' +
            'organisation.',
          code: 'roles.not_found',
        });
      }
      if (role.scopeKind === 'platform') {
        // Un rôle plateforme (platform_admin, rules_validator, support_agent)
        // ne s'attribue PAS via une invitation d'organisation.
        throw new BadRequestException({
          type: 'https://guc.cm/errors/bad-request',
          title: 'Rôle plateforme interdit',
          status: 400,
          detail:
            'Les rôles plateforme s’attribuent via ' +
            '`/v1/platform/users/:id/roles`, pas via une invitation.',
          code: 'invitations.platform_role_forbidden',
        });
      }
    }

    // ── 4. Anti-doublon (même contact, même org, encore en attente) ─────
    const duplicate = await this.repo.findPendingByOrgAndContact(
      ctx,
      organizationId,
      input.inviteeEmail ?? null,
      input.inviteePhone ?? null,
    );
    if (duplicate) {
      throw new ConflictException({
        type: 'https://guc.cm/errors/conflict',
        title: 'Invitation déjà en cours',
        status: 409,
        detail:
          'Une invitation est déjà en attente pour ce contact dans cette ' +
          'organisation. Révoquez-la d’abord pour en créer une nouvelle.',
        code: 'invitations.already_pending',
        inviteeEmail: duplicate.inviteeEmail,
        inviteePhone: duplicate.inviteePhone,
        expiresAt: duplicate.expiresAt.toISOString(),
      } as Record<string, unknown>);
    }

    // ── 5. Jeton + hash ──────────────────────────────────────────────────
    const token = randomBytes(32).toString('base64url'); // ~43 chars, URL-safe
    const tokenHash = this.hashToken(token);

    // ── 6. INSERT ────────────────────────────────────────────────────────
    const invitation = await this.repo.create(ctx, {
      organizationId,
      invitationKind: input.invitationKind,
      inviteeEmail: input.inviteeEmail ?? null,
      inviteePhone: input.inviteePhone ?? null,
      roleId: input.roleId ?? null,
      periodFrom: input.periodFrom ?? null,
      periodTo: input.periodTo ?? null,
      tokenHash,
      invitedBy: ctx.userId,
      expiresInSeconds: input.expiresInSeconds,
    });

    this.logger.log(
      `Invitation créée (id=${invitation.id}, org=${organizationId}, ` +
        `kind=${input.invitationKind}, ` +
        `invitee=${this.maskContact(input.inviteeEmail, input.inviteePhone)})`,
    );

    // ── 7. Réponse ───────────────────────────────────────────────────────
    const previewUrl = `${this.webPublicUrl}/invitations/${token}`;
    return this.toResult(invitation, token, previewUrl);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTERNES
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * HMAC-SHA256 hex du jeton. **Seul le hash est persisté** — le jeton brut
   * n'apparaît nulle part en DB. Le même hash est recalculé côté
   * `PreviewInvitationUseCase` / `AcceptInvitationUseCase` pour la recherche.
   *
   * ⚠️ HMAC (et pas SHA-256 pur) : même en cas de fuite de la table
   *    `invitations`, un attaquant ne peut pas brute-forcer les jetons
   *    (32 octets aléatoires) sans `SERVICE_HMAC_SECRET`.
   */
  private hashToken(token: string): string {
    return createHmac('sha256', this.hmacSecret).update(token).digest('hex');
  }

  /**
   * Mappe `InvitationsRow` → `InviteMemberResult`. `tokenHash` et
   * `invitedBy` ne sortent pas du service.
   */
  private toResult(
    row: InvitationsRow,
    token: string,
    previewUrl: string,
  ): InviteMemberResult {
    return {
      invitationId: row.id,
      organizationId: row.organizationId,
      kind: row.invitationKind,
      inviteeEmail: row.inviteeEmail,
      inviteePhone: row.inviteePhone,
      expiresAt: row.expiresAt.toISOString(),
      token,
      previewUrl,
    };
  }

  /**
   * Masque partiellement le contact pour le log (jamais en clair dans les
   * logs — les coordonnées sont des données personnelles RGPD).
   */
  private maskContact(email?: string, phone?: string): string {
    if (email) {
      const [local, domain] = email.split('@');
      return `${local.slice(0, 2)}***@${domain}`;
    }
    if (phone) {
      return `${phone.slice(0, 3)}•••${phone.slice(-2)}`;
    }
    return '∅';
  }
}
