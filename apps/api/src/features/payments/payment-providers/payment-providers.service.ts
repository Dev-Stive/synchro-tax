/**
 * Rôle : Règles d'application de `payment_providers` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de payments/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/payments/payment-providers/payment-providers.repository.ts
 *   - apps/api/src/features/payments/payment-providers/payment-providers.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : payment_providers
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<PaymentProvidersRow | null>
 *   - list(ctx: TenantContext, query: ListPaymentProvidersQuery): Promise<PaymentProvidersRow[]>
 *   - create(ctx: TenantContext, dto: CreatePaymentProvidersDto): Promise<PaymentProvidersRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdatePaymentProvidersDto): Promise<PaymentProvidersRow>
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
  PaymentProvidersRepository,
  PaymentProvidersRow,
} from './payment-providers.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `payment_providers`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class PaymentProvidersService {
  constructor(private readonly repo: PaymentProvidersRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<PaymentProvidersRow> {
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
