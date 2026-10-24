/**
 * Rôle : Règles d'application de `support_ticket_messages` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de support/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/support/support-ticket-messages/support-ticket-messages.repository.ts
 *   - apps/api/src/features/support/support-ticket-messages/support-ticket-messages.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : support_ticket_messages
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<SupportTicketMessagesRow | null>
 *   - list(ctx: TenantContext, query: ListSupportTicketMessagesQuery): Promise<SupportTicketMessagesRow[]>
 *   - create(ctx: TenantContext, dto: CreateSupportTicketMessagesDto): Promise<SupportTicketMessagesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateSupportTicketMessagesDto): Promise<SupportTicketMessagesRow>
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
  SupportTicketMessagesRepository,
  SupportTicketMessagesRow,
} from './support-ticket-messages.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `support_ticket_messages`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class SupportTicketMessagesService {
  constructor(private readonly repo: SupportTicketMessagesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<SupportTicketMessagesRow> {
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
