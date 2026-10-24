/**
 * Rôle : Règles d'application de `app_subscriptions` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de app-platform/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/app-platform/app-subscriptions/app-subscriptions.repository.ts
 *   - apps/api/src/features/app-platform/app-subscriptions/app-subscriptions.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : app_subscriptions
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<AppSubscriptionsRow | null>
 *   - list(ctx: TenantContext, query: ListAppSubscriptionsQuery): Promise<AppSubscriptionsRow[]>
 *   - create(ctx: TenantContext, dto: CreateAppSubscriptionsDto): Promise<AppSubscriptionsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateAppSubscriptionsDto): Promise<AppSubscriptionsRow>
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
  AppSubscriptionsRepository,
  AppSubscriptionsRow,
} from './app-subscriptions.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `app_subscriptions`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class AppSubscriptionsService {
  constructor(private readonly repo: AppSubscriptionsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<AppSubscriptionsRow> {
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
