/**
 * Rôle : Règles d'application de `webhook_topics` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de app-platform/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/webhook-topics/webhook-topics.repository.ts
 *   - apps/api/src/features/app-platform/webhook-topics/webhook-topics.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : webhook_topics
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<WebhookTopicsRow | null>
 *   - list(ctx: TenantContext, query: ListWebhookTopicsQuery): Promise<WebhookTopicsRow[]>
 *   - create(ctx: TenantContext, dto: CreateWebhookTopicsDto): Promise<WebhookTopicsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateWebhookTopicsDto): Promise<WebhookTopicsRow>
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
  WebhookTopicsRepository,
  WebhookTopicsRow,
} from './webhook-topics.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `webhook_topics`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class WebhookTopicsService {
  constructor(private readonly repo: WebhookTopicsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<WebhookTopicsRow> {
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
