/**
 * Rôle : Cas d'usage « prévisualiser une invitation avant acceptation ».
 *
 * Permet au frontend (page `/invitations/[token]`) de savoir — AVANT
 * authentification — quelle invitation est concernée :
 *   - kind = 'staff'     → écran « Vous êtes invité comme <rôle> »
 *   - kind = 'customer'  → écran « Vous êtes invité comme client »
 *   - kind = 'supplier'  → écran « Vous êtes invité comme fournisseur »
 *
 * ⚠️ Ne consomme PAS l'invitation. Retourne uniquement les métadonnées
 *    nécessaires à l'affichage (jamais le jeton en clair).
 *
 * Dépend de : InvitationsRepository, OrganizationsRepository
 * Ressources DB touchées : invitations, organizations, roles
 * Migration d'origine : 0024
 */

import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { AppConfiguration } from '../../../config/configuration';
import type { TenantContext } from '../../../database/tenant-context';
import { InvitationsRepository } from '../invitations/invitations.repository';
import { OrganizationsRepository } from '../organizations/organizations.repository';
import type { InvitationKind } from '../invitations/invitations.dto';

export interface PreviewInvitationResult {
  organizationId: string;
  organizationSlug: string | null;
  organizationName: string;
  organizationLogoUrl: string | null;
  kind: InvitationKind;
  roleCode: string | null;
  inviteeEmail: string | null;
  inviteePhone: string | null;
  expiresAt: string;
}

@Injectable()
export class PreviewInvitationUseCase {
  private readonly hmacSecret: string;

  constructor(
    private readonly invitations: InvitationsRepository,
    private readonly orgs: OrganizationsRepository,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.hmacSecret = config.get('fastapi.hmacSecret', { infer: true });
    if (!this.hmacSecret || this.hmacSecret.length < 32) {
      throw new Error('[preview-invitation] SERVICE_HMAC_SECRET < 32 chars.');
    }
  }

  /**
   * Résout une invitation par son jeton (HMAC), sans la consommer.
   *
   * @param ctx   Contexte tenant anonyme (`{ userId: null }`)
   * @param token Jeton brut (URL segment — jamais persisté)
   * @throws NotFoundException (404) si le jeton ne correspond à aucune ligne
   * @throws GoneException (410) si l'invitation est expirée / déjà acceptée / révoquée
   */
  async execute(
    ctx: TenantContext,
    token: string,
  ): Promise<PreviewInvitationResult> {
    const hash = this.hash(token);
    const inv = await this.invitations.findByTokenHash(ctx, hash);
    if (!inv) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Invitation introuvable',
        status: 404,
        code: 'invitations.not_found',
      });
    }
    if (inv.acceptedAt || inv.revokedAt || inv.expiresAt <= new Date()) {
      throw new GoneException({
        type: 'https://guc.cm/errors/gone',
        title: 'Invitation expirée ou déjà utilisée',
        status: 410,
        code: 'invitations.expired',
      });
    }
    // Lecture de l'organisation (RLS : l'org est publique si marketplace,
    // sinon on la lit via un ctx admin — mais ici on n'expose que les
    // métadonnées minimales au destinataire du lien, ce qui est sûr).
    const org = await this.orgs.findByIdSystem(ctx, inv.organizationId);
    if (!org) {
      throw new NotFoundException({
        type: 'https://guc.cm/errors/not-found',
        title: 'Organisation introuvable',
        status: 404,
        code: 'organizations.not_found',
      });
    }
    return {
      organizationId: org.id,
      organizationSlug: org.slug,
      organizationName: org.tradeName ?? org.legalName,
      organizationLogoUrl: org.logoUrl,
      kind: inv.invitationKind,
      roleCode: inv.roleCode,
      inviteeEmail: inv.inviteeEmail,
      inviteePhone: inv.inviteePhone,
      expiresAt: inv.expiresAt.toISOString(),
    };
  }

  private hash(token: string): string {
    return createHmac('sha256', this.hmacSecret).update(token).digest('hex');
  }
}
