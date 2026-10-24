/**
 * Rôle : Règles d'application de `identifier_schemes` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de reference/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/identifier-schemes/identifier-schemes.repository.ts
 *   - apps/api/src/features/reference/identifier-schemes/identifier-schemes.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : identifier_schemes
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<IdentifierSchemesRow | null>
 *   - list(ctx: TenantContext, query: ListIdentifierSchemesQuery): Promise<IdentifierSchemesRow[]>
 *   - create(ctx: TenantContext, dto: CreateIdentifierSchemesDto): Promise<IdentifierSchemesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateIdentifierSchemesDto): Promise<IdentifierSchemesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  IdentifierSchemesRepository,
  IdentifierSchemesRow,
} from './identifier-schemes.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `identifier_schemes`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class IdentifierSchemesService {
  constructor(private readonly repo: IdentifierSchemesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<IdentifierSchemesRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, limit?: number) {
    return this.repo.list(ctx, limit);
  }

  // TODO: create/update/delete si exposés
}
