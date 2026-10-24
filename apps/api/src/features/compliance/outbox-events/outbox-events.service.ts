/**
 * Rôle : Règles d'application de `outbox_events` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de compliance/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/outbox-events/outbox-events.repository.ts
 *   - apps/api/src/features/compliance/outbox-events/outbox-events.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : outbox_events
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<OutboxEventsRow | null>
 *   - list(ctx: TenantContext, query: ListOutboxEventsQuery): Promise<OutboxEventsRow[]>
 *   - create(ctx: TenantContext, dto: CreateOutboxEventsDto): Promise<OutboxEventsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateOutboxEventsDto): Promise<OutboxEventsRow>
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
  OutboxEventsRepository,
  OutboxEventsRow,
} from './outbox-events.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `outbox_events`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class OutboxEventsService {
  constructor(private readonly repo: OutboxEventsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<OutboxEventsRow> {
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
