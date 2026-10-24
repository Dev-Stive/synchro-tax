/**
 * Rôle : Règles d'application de `invoices` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de invoicing/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/invoicing/invoices/invoices.repository.ts
 *   - apps/api/src/features/invoicing/invoices/invoices.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : invoices
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<InvoicesRow | null>
 *   - list(ctx: TenantContext, query: ListInvoicesQuery): Promise<InvoicesRow[]>
 *   - create(ctx: TenantContext, dto: CreateInvoicesDto): Promise<InvoicesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateInvoicesDto): Promise<InvoicesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0006_invoicing
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import { InvoicesRepository, InvoicesRow } from './invoices.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `invoices`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class InvoicesService {
  constructor(private readonly repo: InvoicesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<InvoicesRow> {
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
