/**
 * Rôle : Agrégat « mes organisations » — projection + sérialisation.
 *
 * Migration d'origine : 0024
 */

import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { TenantContext } from '../../../database/tenant-context';
import type {
  ListMyOrganizationsResponseDto,
  MyOrganizationItemDto,
} from './my-organizations.dto';
import { MyOrganizationsRepository } from './my-organizations.repository';

@Injectable()
export class MyOrganizationsService {
  constructor(private readonly repo: MyOrganizationsRepository) {}

  /**
   * Liste les organisations du compte authentifié.
   *
   * @param ctx Contexte tenant (requiert `ctx.userId`)
   * @throws UnauthorizedException (401) si `ctx.userId` est null
   */
  async list(ctx: TenantContext): Promise<ListMyOrganizationsResponseDto> {
    if (!ctx.userId) {
      throw new UnauthorizedException({
        type: 'https://guc.cm/errors/auth-required',
        title: 'Authentification requise',
        status: 401,
        code: 'auth.required',
      });
    }
    const rows = await this.repo.listForUser(ctx, ctx.userId);
    return {
      items: rows.map<MyOrganizationItemDto>((r) => ({
        id: r.id,
        slug: r.slug,
        displayName: r.displayName,
        logoUrl: r.logoUrl,
        countryCode: r.countryCode,
        kind: r.kind,
        status: r.status,
        joinedAt: r.joinedAt.toISOString(),
        roleCode: r.roleCode,
      })),
    };
  }
}
