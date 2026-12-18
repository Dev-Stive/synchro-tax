/**
 * Rôle : Règles d'application de `support_tickets` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de support/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/support/support-tickets/support-tickets.repository.ts
 *   - apps/api/src/features/support/support-tickets/support-tickets.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : support_tickets
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<SupportTicketsRow | null>
 *   - list(ctx: TenantContext, query: ListSupportTicketsQuery): Promise<SupportTicketsRow[]>
 *   - create(ctx: TenantContext, dto: CreateSupportTicketsDto): Promise<SupportTicketsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateSupportTicketsDto): Promise<SupportTicketsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0009_platform
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  SupportTicketsRepository,
  SupportTicketsRow,
} from './support-tickets.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `support_tickets`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class SupportTicketsService {
  constructor(private readonly repo: SupportTicketsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<SupportTicketsRow> {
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
