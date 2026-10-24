/**
 * Rôle : Règles d'application de `tax_centres` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de reference/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/reference/tax-centres/tax-centres.repository.ts
 *   - apps/api/src/features/reference/tax-centres/tax-centres.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_centres
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxCentresRow | null>
 *   - list(ctx: TenantContext, query: ListTaxCentresQuery): Promise<TaxCentresRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxCentresDto): Promise<TaxCentresRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxCentresDto): Promise<TaxCentresRow>
 *   - delete(ctx: TenantContext, id: string): Promise<void>
 *
 * À respecter :
 *   - Vérifier la permission AVANT toute opération (PermissionsGuard).
 *   - Toute écriture doit produire une ligne audit_events.
 *   - Ne jamais écrire le statut directement : utiliser un cas d'usage dédié.
 *   - Injecter le repository via constructor(private readonly repo: ...).
 *   - Erreurs métier : throw new ConflictException() / NotFoundException() / BadRequestException().
 *
 * Migrations d'origine : 0013_cemac_multicountry
 */
import { Injectable, NotFoundException } from '@nestjs/common';

import { TaxCentresRepository, TaxCentresRow } from './tax-centres.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_centres`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxCentresService {
  constructor(private readonly repo: TaxCentresRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxCentresRow> {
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
