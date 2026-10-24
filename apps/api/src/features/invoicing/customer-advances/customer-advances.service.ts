/**
 * Rôle : Règles d'application de `customer_advances` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de invoicing/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/customer-advances/customer-advances.repository.ts
 *   - apps/api/src/features/invoicing/customer-advances/customer-advances.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : customer_advances
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<CustomerAdvancesRow | null>
 *   - list(ctx: TenantContext, query: ListCustomerAdvancesQuery): Promise<CustomerAdvancesRow[]>
 *   - create(ctx: TenantContext, dto: CreateCustomerAdvancesDto): Promise<CustomerAdvancesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateCustomerAdvancesDto): Promise<CustomerAdvancesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0018_commerce_payroll
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  CustomerAdvancesRepository,
  CustomerAdvancesRow,
} from './customer-advances.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `customer_advances`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class CustomerAdvancesService {
  constructor(private readonly repo: CustomerAdvancesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<CustomerAdvancesRow> {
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
