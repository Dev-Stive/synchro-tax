/**
 * Rôle : Règles d'application de `data_requests` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de compliance/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/compliance/data-requests/data-requests.repository.ts
 *   - apps/api/src/features/compliance/data-requests/data-requests.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : data_requests
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<DataRequestsRow | null>
 *   - list(ctx: TenantContext, query: ListDataRequestsQuery): Promise<DataRequestsRow[]>
 *   - create(ctx: TenantContext, dto: CreateDataRequestsDto): Promise<DataRequestsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateDataRequestsDto): Promise<DataRequestsRow>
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
  DataRequestsRepository,
  DataRequestsRow,
} from './data-requests.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `data_requests`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class DataRequestsService {
  constructor(private readonly repo: DataRequestsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<DataRequestsRow> {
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
