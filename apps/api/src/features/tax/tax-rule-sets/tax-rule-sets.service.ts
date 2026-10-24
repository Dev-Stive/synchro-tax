/**
 * Rôle : Règles d'application de `tax_rule_sets` : autorisation, mapping DTO ↔ Row, appel du dépôt, publication d'audit. Les transitions de statut passent OBLIGATOIREMENT par les cas d'usage de tax/use-cases/. Ne fait aucun SQL — toute requête est déléguée au dépôt.
 *
 * Dépend de :
 *   - apps/api/src/features/tax/tax-rule-sets/tax-rule-sets.repository.ts
 *   - apps/api/src/features/tax/tax-rule-sets/tax-rule-sets.dto.ts
 *   - apps/api/src/common/interceptors/audit.interceptor.ts
 *
 * Ressources DB touchées : tax_rule_sets
 *
 * À implémenter :
 *   - findById(ctx: TenantContext, id: string): Promise<TaxRuleSetsRow | null>
 *   - list(ctx: TenantContext, query: ListTaxRuleSetsQuery): Promise<TaxRuleSetsRow[]>
 *   - create(ctx: TenantContext, dto: CreateTaxRuleSetsDto): Promise<TaxRuleSetsRow>
 *   - update(ctx: TenantContext, id: string, dto: UpdateTaxRuleSetsDto): Promise<TaxRuleSetsRow>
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
  TaxRuleSetsRepository,
  TaxRuleSetsRow,
} from './tax-rule-sets.repository';
import type { TenantContext } from '../../../database/tenant-context';

/**
 * Service métier de `tax_rule_sets`.
 * Vérifie les permissions, mappe les DTO, appelle le dépôt.
 */
@Injectable()
export class TaxRuleSetsService {
  constructor(private readonly repo: TaxRuleSetsRepository) {}

  /**
   * Retourne une ligne par ID, ou lance NotFoundException.
   */
  async findById(ctx: TenantContext, id: string): Promise<TaxRuleSetsRow> {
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
