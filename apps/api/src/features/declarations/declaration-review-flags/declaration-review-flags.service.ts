/**
 * Rôle : Règles d'application de `declaration_review_flags` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de declarations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-review-flags/declaration-review-flags.repository.ts
 *   - apps/api/src/features/declarations/declaration-review-flags/declaration-review-flags.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : declaration_review_flags
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DeclarationReviewFlagsRow | null>
 *   - list(ctx: TenantContext, query: ListDeclarationReviewFlagsQuery): Promise<DeclarationReviewFlagsRow[]>
 *   - create(ctx: TenantContext, dto: CreateDeclarationReviewFlagsDto): Promise<DeclarationReviewFlagsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDeclarationReviewFlagsDto): Promise<DeclarationReviewFlagsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0016_declarations_advanced
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  DeclarationReviewFlagsRepository,
  DeclarationReviewFlagsRow,
} from './declaration-review-flags.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `declaration_review_flags`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DeclarationReviewFlagsService {
  constructor(private readonly repo: DeclarationReviewFlagsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<DeclarationReviewFlagsRow> {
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
