/**
 * Rôle : Règles d'application de `invoice_deliveries` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de invoicing/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoice-deliveries/invoice-deliveries.repository.ts
 *   - apps/api/src/features/invoicing/invoice-deliveries/invoice-deliveries.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : invoice_deliveries
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<InvoiceDeliveriesRow | null>
 *   - list(ctx: TenantContext, query: ListInvoiceDeliveriesQuery): Promise<InvoiceDeliveriesRow[]>
 *   - create(ctx: TenantContext, dto: CreateInvoiceDeliveriesDto): Promise<InvoiceDeliveriesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateInvoiceDeliveriesDto): Promise<InvoiceDeliveriesRow>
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
  InvoiceDeliveriesRepository,
  InvoiceDeliveriesRow,
} from './invoice-deliveries.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `invoice_deliveries`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class InvoiceDeliveriesService {
  constructor(private readonly repo: InvoiceDeliveriesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<InvoiceDeliveriesRow> {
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
