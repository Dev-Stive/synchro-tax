/**
 * Rôle : Règles d'application de `declaration_events` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de declarations/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/declarations/declaration-events/declaration-events.repository.ts
 *   - apps/api/src/features/declarations/declaration-events/declaration-events.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : declaration_events
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DeclarationEventsRow | null>
 *   - list(ctx: TenantContext, query: ListDeclarationEventsQuery): Promise<DeclarationEventsRow[]>
 *   - create(ctx: TenantContext, dto: CreateDeclarationEventsDto): Promise<DeclarationEventsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDeclarationEventsDto): Promise<DeclarationEventsRow>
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
  DeclarationEventsRepository,
  DeclarationEventsRow,
} from './declaration-events.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `declaration_events`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DeclarationEventsService {
  constructor(private readonly repo: DeclarationEventsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<DeclarationEventsRow> {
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
