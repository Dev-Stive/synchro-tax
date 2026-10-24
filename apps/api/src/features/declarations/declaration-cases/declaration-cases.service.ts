/**
 * Rôle : Règles d'application de `declaration_cases` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de declarations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-cases/declaration-cases.repository.ts
 *   - apps/api/src/features/declarations/declaration-cases/declaration-cases.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : declaration_cases
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DeclarationCasesRow | null>
 *   - list(ctx: TenantContext, query: ListDeclarationCasesQuery): Promise<DeclarationCasesRow[]>
 *   - create(ctx: TenantContext, dto: CreateDeclarationCasesDto): Promise<DeclarationCasesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDeclarationCasesDto): Promise<DeclarationCasesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  DeclarationCasesRepository,
  DeclarationCasesRow,
} from './declaration-cases.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `declaration_cases`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DeclarationCasesService {
  constructor(private readonly repo: DeclarationCasesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DeclarationCasesRow> {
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
