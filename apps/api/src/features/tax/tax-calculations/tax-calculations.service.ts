/**
 * Rôle : Règles d'application de `tax_calculations` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-calculations/tax-calculations.repository.ts
 *   - apps/api/src/features/tax/tax-calculations/tax-calculations.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_calculations
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxCalculationsRow | null>
 *   - list(ctx: TenantContext, query: ListTaxCalculationsQuery): Promise<TaxCalculationsRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxCalculationsDto): Promise<TaxCalculationsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxCalculationsDto): Promise<TaxCalculationsRow>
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
  TaxCalculationsRepository,
  TaxCalculationsRow,
} from './tax-calculations.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_calculations`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxCalculationsService {
  constructor(private readonly repo: TaxCalculationsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxCalculationsRow> {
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
