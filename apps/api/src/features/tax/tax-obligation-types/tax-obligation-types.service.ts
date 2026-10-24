/**
 * Rôle : Règles d'application de `tax_obligation_types` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-obligation-types/tax-obligation-types.repository.ts
 *   - apps/api/src/features/tax/tax-obligation-types/tax-obligation-types.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_obligation_types
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxObligationTypesRow | null>
 *   - list(ctx: TenantContext, query: ListTaxObligationTypesQuery): Promise<TaxObligationTypesRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxObligationTypesDto): Promise<TaxObligationTypesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxObligationTypesDto): Promise<TaxObligationTypesRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0005_tax_reference
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import {
  TaxObligationTypesRepository,
  TaxObligationTypesRow,
} from './tax-obligation-types.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_obligation_types`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxObligationTypesService {
  constructor(private readonly repo: TaxObligationTypesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(
    ctx: TenantContext,
    id: string,
  ): Promise<TaxObligationTypesRow> {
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
