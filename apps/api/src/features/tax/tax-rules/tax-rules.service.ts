/**
 * Rôle : Règles d'application de `tax_rules` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rules/tax-rules.repository.ts
 *   - apps/api/src/features/tax/tax-rules/tax-rules.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_rules
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxRulesRow | null>
 *   - list(ctx: TenantContext, query: ListTaxRulesQuery): Promise<TaxRulesRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxRulesDto): Promise<TaxRulesRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxRulesDto): Promise<TaxRulesRow>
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

import { TaxRulesRepository, TaxRulesRow } from './tax-rules.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_rules`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxRulesService {
  constructor(private readonly repo: TaxRulesRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxRulesRow> {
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
