/**
 * Rôle : Règles d'application de `payroll_lines` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de payroll/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/payroll/payroll-lines/payroll-lines.repository.ts
 *   - apps/api/src/features/payroll/payroll-lines/payroll-lines.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : payroll_lines
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<PayrollLinesRow | null>
 *   - list(ctx: TenantContext, query: ListPayrollLinesQuery): Promise<PayrollLinesRow[]>
 *   - create(ctx: TenantContext, dto: CreatePayrollLinesDto): Promise<PayrollLinesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdatePayrollLinesDto): Promise<PayrollLinesRow>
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
  PayrollLinesRepository,
  PayrollLinesRow,
} from './payroll-lines.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `payroll_lines`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class PayrollLinesService {
  constructor(private readonly repo: PayrollLinesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<PayrollLinesRow> {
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
