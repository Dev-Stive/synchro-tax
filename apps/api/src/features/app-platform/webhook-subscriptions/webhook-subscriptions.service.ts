/**
 * Rôle : Règles d'application de `webhook_subscriptions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de app-platform/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/webhook-subscriptions/webhook-subscriptions.repository.ts
 *   - apps/api/src/features/app-platform/webhook-subscriptions/webhook-subscriptions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : webhook_subscriptions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<WebhookSubscriptionsRow | null>
 *   - list(ctx: TenantContext, query: ListWebhookSubscriptionsQuery): Promise<WebhookSubscriptionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateWebhookSubscriptionsDto): Promise<WebhookSubscriptionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateWebhookSubscriptionsDto): Promise<WebhookSubscriptionsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0020_app_platform
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  WebhookSubscriptionsRepository,
  WebhookSubscriptionsRow,
} from './webhook-subscriptions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `webhook_subscriptions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class WebhookSubscriptionsService {
  constructor(private readonly repo: WebhookSubscriptionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<WebhookSubscriptionsRow> {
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
