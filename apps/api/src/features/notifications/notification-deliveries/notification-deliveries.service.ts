/**
 * Rôle : Règles d'application de `notification_deliveries` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de notifications/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/notifications/notification-deliveries/notification-deliveries.repository.ts
 *   - apps/api/src/features/notifications/notification-deliveries/notification-deliveries.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : notification_deliveries
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<NotificationDeliveriesRow | null>
 *   - list(ctx: TenantContext, query: ListNotificationDeliveriesQuery): Promise<NotificationDeliveriesRow[]>
 *   - create(ctx: TenantContext, dto: CreateNotificationDeliveriesDto): Promise<NotificationDeliveriesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateNotificationDeliveriesDto): Promise<NotificationDeliveriesRow>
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
  NotificationDeliveriesRepository,
  NotificationDeliveriesRow,
} from './notification-deliveries.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `notification_deliveries`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class NotificationDeliveriesService {
  constructor(private readonly repo: NotificationDeliveriesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<NotificationDeliveriesRow> {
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
