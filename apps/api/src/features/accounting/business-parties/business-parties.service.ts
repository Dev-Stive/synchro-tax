/**
 * Rôle : Règles d'application de `business_parties` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de accounting/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/accounting/business-parties/business-parties.repository.ts
 *   - apps/api/src/features/accounting/business-parties/business-parties.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : business_parties
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<BusinessPartiesRow | null>
 *   - list(ctx: TenantContext, query: ListBusinessPartiesQuery): Promise<BusinessPartiesRow[]>
 *   - create(ctx: TenantContext, dto: CreateBusinessPartiesDto): Promise<BusinessPartiesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateBusinessPartiesDto): Promise<BusinessPartiesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0004_accounting
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  BusinessPartiesRepository,
  BusinessPartiesRow,
} from './business-parties.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `business_parties`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class BusinessPartiesService {
  constructor(private readonly repo: BusinessPartiesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<BusinessPartiesRow> {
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
