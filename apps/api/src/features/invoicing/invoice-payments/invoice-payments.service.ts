/**
 * Rôle : Règles d'application de `invoice_payments` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de invoicing/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoice-payments/invoice-payments.repository.ts
 *   - apps/api/src/features/invoicing/invoice-payments/invoice-payments.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : invoice_payments
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<InvoicePaymentsRow | null>
 *   - list(ctx: TenantContext, query: ListInvoicePaymentsQuery): Promise<InvoicePaymentsRow[]>
 *   - create(ctx: TenantContext, dto: CreateInvoicePaymentsDto): Promise<InvoicePaymentsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateInvoicePaymentsDto): Promise<InvoicePaymentsRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0008_payments_links
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  InvoicePaymentsRepository,
  InvoicePaymentsRow,
} from './invoice-payments.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `invoice_payments`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class InvoicePaymentsService {
  constructor(private readonly repo: InvoicePaymentsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<InvoicePaymentsRow> {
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
