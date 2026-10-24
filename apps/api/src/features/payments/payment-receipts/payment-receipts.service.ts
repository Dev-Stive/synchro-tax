/**
 * Rôle : Règles d'application de `payment_receipts` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de payments/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/payments/payment-receipts/payment-receipts.repository.ts
 *   - apps/api/src/features/payments/payment-receipts/payment-receipts.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : payment_receipts
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<PaymentReceiptsRow | null>
 *   - list(ctx: TenantContext, query: ListPaymentReceiptsQuery): Promise<PaymentReceiptsRow[]>
 *   - create(ctx: TenantContext, dto: CreatePaymentReceiptsDto): Promise<PaymentReceiptsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdatePaymentReceiptsDto): Promise<PaymentReceiptsRow>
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
  PaymentReceiptsRepository,
  PaymentReceiptsRow,
} from './payment-receipts.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `payment_receipts`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class PaymentReceiptsService {
  constructor(private readonly repo: PaymentReceiptsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<PaymentReceiptsRow> {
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
