/**
 * Rôle : Règles d'application de `tax_calculation_entries` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-calculation-entries/tax-calculation-entries.repository.ts
 *   - apps/api/src/features/tax/tax-calculation-entries/tax-calculation-entries.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_calculation_entries
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxCalculationEntriesRow | null>
 *   - list(ctx: TenantContext, query: ListTaxCalculationEntriesQuery): Promise<TaxCalculationEntriesRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxCalculationEntriesDto): Promise<TaxCalculationEntriesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxCalculationEntriesDto): Promise<TaxCalculationEntriesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0007_tax_declarations
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  TaxCalculationEntriesRepository,
  TaxCalculationEntriesRow,
} from './tax-calculation-entries.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_calculation_entries`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxCalculationEntriesService {
  constructor(private readonly repo: TaxCalculationEntriesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<TaxCalculationEntriesRow> {
    const row = await this.repo.findById(ctx, id);
    if (!row) throw new NotFoundException();
    return row;
  }

  /** Liste paginée. */
  list(ctx: TenantContext, limit?: number) {
    return this.repo.list(ctx, limit);
  }

  async listForCalculation(ctx: TenantContext, calculationId: string) {
    const rows = await this.repo.listForCalculation(ctx, calculationId);
    if (rows.length === 0) throw new NotFoundException();
    return rows;
  }

  // TODO: create/update/delete si exposés
}
