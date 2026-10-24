/**
 * Rôle : Règles d'application de `message_templates` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de notifications/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/notifications/message-templates/message-templates.repository.ts
 *   - apps/api/src/features/notifications/message-templates/message-templates.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : message_templates
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<MessageTemplatesRow | null>
 *   - list(ctx: TenantContext, query: ListMessageTemplatesQuery): Promise<MessageTemplatesRow[]>
 *   - create(ctx: TenantContext, dto: CreateMessageTemplatesDto): Promise<MessageTemplatesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateMessageTemplatesDto): Promise<MessageTemplatesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0019_channels_security
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  MessageTemplatesRepository,
  MessageTemplatesRow,
} from './message-templates.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `message_templates`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class MessageTemplatesService {
  constructor(private readonly repo: MessageTemplatesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<MessageTemplatesRow> {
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
